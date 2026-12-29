# How the allocation is checked

## Setting and data

The [transport cost allocation study](https://www.nickmattei.net/docs/vrg.pdf) discusses fairness in industrial collaboration. [On Traveling Salesman Games with Asymmetric Costs](https://www2.isye.gatech.edu/~atoriello3/atsp_game_v3.pdf) describes the depot game and the fraction of the bill that can be recovered. We use the symmetric metric case. This implementation pairs a specific blocking route with the charge that triggers it, produces dual bounds and measures the remaining bargaining room. The usefulness of this interface to actual purchasing groups is a hypothesis. There was no field trial.

The 54 rows in [airports.csv](tests/airports.csv) contain only codes and coordinates from [OurAirports Australia](https://ourairports.com/countries/AU/airports.csv), [public domain](https://ourairports.com/about.html). The extract uses AU-VIC, AU-TAS, AU-NSW, AU-SA and AU-ACT, a nonempty IATA code and scheduled_service equal to 1. The upstream file changes. Use the bundled extract to reproduce. One leg costs the ceiling of haversine distance in kilometres with radius 6,371 km. These are hypothetical cost units. The sketch is a latitude–longitude diagram.

The first input with ABX as the ninth customer already had stable Shapley charges. We retained [that null result](tests/no-change.json), fixed the depot and first eight customers and screened the 44 remaining replacements. MRZ produced the largest blocking excess and became the demonstration. [All comparisons](evidence/selection.json) are recomputed by tests/core.mjs. The example was selected to show a failure. It cannot estimate a failure rate.

## From the matrix to every outside option

Write C(S) for the shortest round trip serving group S, C(∅)=0 and T=C(N). Bit j−1 selects customer j. engine.mjs stores a minimum path cost and predecessor for each pair of a nonempty mask and a final customer. For a singleton use the outbound leg. Otherwise remove the last customer and minimise predecessor cost plus the joining leg. Close at the depot. This takes O(n² 2ⁿ) time and O(n 2ⁿ) storage including all witnesses. Even 13 legs at 100,000 fit a signed 32-bit integer. Equal minima keep the first scanned option.

For each i, sum C(S∪{i})−C(S) over sets excluding i with weights |S|!(n−1−|S|)!/n!. This gives the Shapley benchmark φ. The metric condition makes insertion costs nonnegative. The alternative baseline weights each customer by its solo round trip. For each split we test all nonempty groups. A strictly positive excess means a cheaper independent tour. The largest positive excess wins, with lowest mask first on ties. A worst mask of zero means none.

## Exact pricing and bounds

We require x ≥ 0 and sum(xᵢ for i in S) ≤ C(S) for all groups, including N. The full-budget core exists when maximum recovery R equals T under these requirements. Otherwise T−R is the minimum outside contribution, assuming separate groups receive none.

Optimise in priority order. No tuning constants trade off the objectives.

1. Maximise total charges.
2. Introduce nonnegative z and impose z ± xᵢ ≤ T ± φᵢ. Maximise z. The largest absolute change is T−z.
3. Introduce nonnegative vᵢ ≤ xᵢ and vᵢ ≤ φᵢ. Maximise ∑vᵢ. At fixed R the total absolute change is R+T−2∑vᵢ.
4. For each customer separately, optimise both signs of xᵢ while retaining all priorities. Zero maximum change already pins every value. Convex combinations of endpoint witnesses attain all intermediate charges for that customer.

We scale costs by a common Shapley denominator and pivot with BigInt determinants. Each dictionary numerator update is a two-by-two determinant divided by the previous basis determinant. Cramer's rule gives integral minors after each exchange. The objective rows are compared lexicographically. Bland's smallest index rule resolves entering and leaving ties.

Initially only the grand tour and auxiliary constraints are present. Solve, check all groups using exact subset sums, add the worst violated inequality and repeat. A feasible relaxed optimum is globally optimal. Added rows remain valid for every endpoint solve. We cap each dictionary solve at 2,000 pivots and each pricing run at 256 relaxation solves or the number of groups, whichever is smaller. Exhaustion raises an error and produces no quote. Exponential storage and simplex worst cases limit the supported size.

### Reading the certificates

A weighted collection of tour inequalities with every customer covered at least once bounds all nonnegative charges. The gap example consists of three paths of length three joining the depot to a junction. Pair the paths in all three ways. Each resulting cycle costs 6. Weight each by ½. Every internal customer appears twice and the junction three times. Thus the cap is 9. The stable charges attain it while the full tour costs 10. There is no full-budget stable solution.

certificate.mjs reconstructs bounds without pivoting. Tour rows are numbered by mask. The next 2n rows alternate the positive and negative z constraints per customer. The last 2n alternate vᵢ−xᵢ ≤ 0 and vᵢ ≤ φᵢ. Weighted left sides must dominate the target coefficient by coefficient, and weighted right sides must equal the achieved value. The first dual is cover. For subsequent rows the targets are λ∑x + z, λ∑x + μz + ∑v, then λ∑x + μz + ν∑v ± xᵢ. Earlier objectives have already been fixed. Multipliers are obtained from reduced costs after solving. Each bound also has a feasible witness. This check assumes the given tour costs and Shapley shares. The CLI separately replays the entire design, including those inputs to the certificate. Verification establishes consistency with embedded data, not the provenance of the input.

## Tests and limits

[The independent oracle](evidence/oracle.json) used 120 seeded cases and three examples. It enumerated 1,056,859 candidate routes and 388,854 arrival orders across 3,501 group records. HiGHS independently solved for revenue, maximum adjustment and aggregate movement. All 499 ranges were checked, including 112 additional endpoint LPs. Maximum absolute disagreement was below 4.4 × 10⁻¹¹ cost units. The airport comparison finds 10 blocking groups under solo weights, one under Shapley and zero under the selected split at the same total. In the gap case, scaling up stable shares to 10 leaves blocking groups. Compare the stable plan to scaled Shapley at 9 for a matched budget.

The initial dense solver exhausted 2,000 pivots on 12 equal-cost customers. Both equal-cost regressions now pass with constraint generation. [Recorded CPU results](evidence/bench.json) include one warm-up and nine timed whole solves per input, including all baselines, routes, range calculations and proof construction. On 12 customers (4,095 groups) the random shortest-path closure took 23.54 ms median, equal legs 8.52 ms and a line 7.61 ms. Peak process RSS across workloads was 146.14 MiB or less. Certificate replay is outside the timed region. These are joint costs, with no speedup claim against a heuristic.

Review exposed sensitivity of tied allocations to index order. Tests reverse the airport order and check that all ranges survive relabelling. Ten proof alterations and [a corrupted visit](tests/damaged.json) must fail. [UI checks](evidence/browser.txt) cover Chromium desktop and emulated phone widths. Physical devices and other engines are untested. Neither ability to pay nor willingness to participate is modelled. Rounded figures may lose exact balance.

All implementation, diagrams and synthetic examples are MIT licensed. The original test harness is adapted from earlier work under the same MIT licence. Test-only dependencies installed separately include Playwright (Apache 2.0), axe-core (MPL 2.0), SciPy and NumPy (BSD licences with bundled library notices). The browser deploy includes none of these dependencies.
