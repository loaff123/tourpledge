"""Independent exhaustive and HiGHS cross-check. Run with python tests/oracle.py."""
import json
import math
import random
import subprocess
from fractions import Fraction
from itertools import pairwise, permutations
from pathlib import Path

import numpy as np
import scipy
from scipy.optimize import linprog

ROOT = Path(__file__).resolve().parents[1]
SEED = 20261229
TOLERANCE = 1e-5


def generate():
    """24 metrics per size. Include ties, small distances and large integers."""
    rng = random.Random(SEED)
    for n in range(2, 7):
        indices = range(n + 1)
        for trial in range(24):
            if trial % 3 == 0:
                # Manhattan distances on a small grid.
                points = [divmod(p, 5) for p in rng.sample(range(25), n + 1)]
                matrix = [[abs(x-a) + abs(y-b) for a, b in points] for x, y in points]
            else:
                # Shortest paths in a random complete undirected graph.
                limit = 10 if trial % 3 == 1 else 100_000
                matrix = [[0] * (n+1) for _ in indices]
                for i in indices:
                    for j in range(i):
                        matrix[i][j] = matrix[j][i] = rng.randint(1, limit)
                for k in indices:
                    for row in matrix:
                        for j in indices:
                            row[j] = min(row[j], row[k] + matrix[k][j])
            yield {"names": ["Hub"] + [str(i+1) for i in range(n)], "matrix": matrix}


def node(source, data=None):
    return json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e", source], cwd=ROOT,
        input=json.dumps(data), text=True))


def rational(value):
    q = Fraction(value)
    assert str(q) == value, value
    return q


def distance(matrix, route):
    return sum(matrix[i][j] for i, j in pairwise(route))


def exhaustive(matrix, members, groups, stats):
    assert len(groups) == len(members) - 1
    costs = [0]
    for mask, group in enumerate(groups, 1):
        assert group["mask"] == mask
        stops = [i+1 for i in members[mask]]
        route = group["route"]
        assert route[0] == route[-1] == 0 and sorted(route[1:-1]) == stops
        best = math.inf
        ties = 0
        for order in permutations(stops):
            cost = distance(matrix, (0, *order, 0))
            if cost < best:
                best, ties = cost, 1
            elif cost == best:
                ties += 1
        assert best == group["cost"] == distance(matrix, route), mask
        costs.append(best)
        stats["tours"] += math.factorial(len(stops))
        stats["tiedGroupsBeyondReversal"] += int(ties > 2)
    return costs


def shapley_by_order(n, costs):
    totals = [0] * n
    for order in permutations(range(n)):
        mask = 0
        for i in order:
            previous = mask
            mask |= 1 << i
            totals[i] += costs[mask] - costs[previous]
    return [Fraction(x, math.factorial(n)) for x in totals]


def highs(members, costs, shapley, need_ranges):
    n = len(shapley)
    incidence = np.array([[int(i in group) for i in range(n)] for group in members[1:]])
    first = linprog(-np.ones(n), A_ub=incidence, b_ub=costs[1:], method="highs")
    assert first.success, first.message

    # Fix revenue at HiGHS' own optimum. Last variable bounds |x_i - phi_i|.
    a = np.vstack([incidence, np.eye(n), -np.eye(n)])
    a = np.column_stack([a, np.r_[np.zeros(len(incidence)), -np.ones(2*n)]])
    phi = np.array(shapley, dtype=float)
    second = linprog(np.r_[np.zeros(n), 1], A_ub=a, b_ub=np.r_[costs[1:], phi, -phi],
                     A_eq=[np.r_[np.ones(n), 0]], b_eq=[-first.fun], method="highs")
    assert second.success, second.message
    # Keep the same optimum cap, but give each absolute change its own variable.
    changes = np.vstack([np.zeros_like(incidence), -np.eye(n), -np.eye(n)])
    total_x = np.r_[np.ones(n), np.zeros(n)]
    total_change = np.r_[np.zeros(n), np.ones(n)]
    model = dict(A_ub=np.column_stack([a[:, :-1], changes]), b_ub=np.r_[costs[1:], phi, -phi],
                 bounds=[(0, None)]*n + [(0, second.fun)]*n, method="highs")
    third = linprog(total_change, A_eq=[total_x], b_eq=[-first.fun], **model)
    assert third.success, third.message

    # Fix all three optima. Each endpoint has its own feasible allocation.
    def endpoint(objective):
        solution = linprog(objective, A_eq=[total_x, total_change],
                           b_eq=[-first.fun, third.fun], **model)
        assert solution.success, solution.message
        return solution.fun

    ranges = [(endpoint(e), -endpoint(-e)) for e in np.eye(n, 2*n)] if need_ranges else []
    return -first.fun, second.fun, third.fun, ranges


def check_plan(plan, charges, members, costs):
    assert list(map(rational, plan["shares"])) == charges and min(charges) >= 0
    # Empty mask is a zero sentinel when there is no positive excess.
    excess = [sum(charges[i] for i in group) - cost
              for group, cost in zip(members, costs, strict=True)]
    worst = plan["worst"]
    assert plan["blocked"] == sum(x > 0 for x in excess)
    assert 0 <= worst < len(members)
    assert rational(plan["excess"]) == max(excess) == excess[worst]
    assert (worst == 0) == (max(excess) == 0)
    return excess


def verify(instance, report, stats):
    matrix = instance["matrix"]
    n = len(matrix) - 1
    assert report["input"] == instance
    members = [[i for i in range(n) if mask & (1 << i)] for mask in range(1 << n)]
    costs = exhaustive(matrix, members, report["groups"], stats)
    total = costs[-1]
    route = report["route"]
    assert route[0] == route[-1] == 0 and sorted(route[1:-1]) == list(range(1, n+1))
    assert total == report["total"] == distance(matrix, route)
    revenue = rational(report["recovery"])
    assert 0 < revenue <= total and rational(report["shortfall"]) == total - revenue
    adjustment = rational(report["adjustment"])
    phi = shapley_by_order(n, costs)
    solo = [costs[1 << i] for i in range(n)]
    plans = report["plans"]
    stable = list(map(rational, plans["stable"]["shares"]))
    assert len(stable) == n and sum(stable) == revenue
    changes = [abs(x-y) for x, y in zip(stable, phi)]
    assert max(changes) == adjustment
    expected = {
        "shapley": phi,
        "proportional": [Fraction(x*total, sum(solo)) for x in solo],
        "matched": [x*revenue/total for x in phi],
        "balanced": [x*total/revenue for x in stable],
        "stable": stable,
    }
    assert plans.keys() == expected.keys()
    for name, charges in expected.items():
        assert sum(charges) == (revenue if name in ("stable", "matched") else total)
        excess = check_plan(plans[name], charges, members, costs)
        if name == "stable":
            assert max(excess) == 0

    # Weak duality certifies exact maximum revenue, even when the core is empty.
    bound, coverage = 0, [0] * n
    for item in report["cover"]:
        mask, weight = item["mask"], rational(item["weight"])
        assert 0 < mask < len(costs) and weight > 0
        bound += weight * costs[mask]
        for i in members[mask]:
            coverage[i] += weight
    assert min(coverage) >= 1 and bound == revenue

    first, second, third, ranges = highs(members, costs, phi, adjustment != 0)
    for name, observed, optimum in [
        ("maxRecoveryError", revenue, first), ("maxAdjustmentError", adjustment, second),
        ("maxL1Error", sum(changes), third),
    ]:
        error = abs(float(observed) - optimum)
        assert error < TOLERANCE, (name, observed, optimum)
        stats[name] = max(stats[name], error)
    assert len(report["ranges"]) == n
    for i, interval in enumerate(report["ranges"]):
        low, high = rational(interval["low"]), rational(interval["high"])
        assert 0 <= low <= stable[i] <= high <= solo[i]
        assert phi[i] - adjustment <= low and high <= phi[i] + adjustment
        if adjustment == 0:
            assert low == high == phi[i]
        else:
            minimum, maximum = ranges[i]
            error = max(abs(float(low) - minimum), abs(float(high) - maximum))
            assert error < TOLERANCE, (i, interval, ranges[i])
            stats["rangeLPs"] += 2
            stats["maxRangeError"] = max(stats["maxRangeError"], error)
        stats["nontrivialRanges"] += int(low < high)
    stats["ranges"] += n
    stats["groups"] += len(costs)-1
    stats["shapleyOrders"] += math.factorial(n)
    stats["shapleyBlockedCases"] += int(plans["shapley"]["blocked"] > 0)
    stats["shortfallCases"] += int(total > revenue)


def main():
    if not __debug__:
        raise RuntimeError("Assertions must be enabled")
    examples = node("""
        import {regional, gap, simple} from './examples.mjs';
        console.log(JSON.stringify({regional, gap, simple}));
    """)
    seeded = list(generate())
    cases = {**examples, **{f"seeded-{i}": case for i, case in enumerate(seeded)}}
    reports = node("""
        import {solve} from './engine.mjs';
        import {checkCertificate} from './certificate.mjs';
        import {readFileSync} from 'node:fs';
        const inputs = JSON.parse(readFileSync(0, 'utf8'));
        console.log(JSON.stringify(inputs.map((input, i) => {
            const report = solve(input);
            if (!checkCertificate(report)) throw new Error('Certificate failed at index ' + i);
            return report;
        })));
    """, list(cases.values()))
    stats = dict(seed=SEED, seeded=len(seeded), examples=list(examples), scipy=scipy.__version__,
                 cases=len(cases), groups=0, tours=0, tiedGroupsBeyondReversal=0, shapleyOrders=0,
                 shapleyBlockedCases=0, shortfallCases=0, maxRecoveryError=0,
                 maxAdjustmentError=0, maxL1Error=0, ranges=0, rangeLPs=0,
                 nontrivialRanges=0, maxRangeError=0)
    for (label, case), report in zip(cases.items(), reports, strict=True):
        try:
            verify(case, report, stats)
            if label == "regional":
                assert report["plans"]["shapley"]["blocked"] > 0
            if label == "gap":
                assert report["total"] == 10 and report["recovery"] == "9"
        except Exception as exc:
            raise AssertionError(f"Oracle failure on {label}, seed {SEED}") from exc
    print(json.dumps(stats, separators=(",", ":")))


if __name__ == "__main__":
    main()
