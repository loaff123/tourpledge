import {readFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {solve} from './engine.mjs'
import {checkCertificate} from './certificate.mjs'
import {regional} from './examples.mjs'

export function verify(report) {
  return isDeepStrictEqual(solve(report.input),report) && checkCertificate(report)
}

if(import.meta.main) {
  try {
    const [arg,file,...extra]=process.argv.slice(2)
    const read=path=>JSON.parse(readFileSync(path,'utf8'))
    if(extra.length || (file && arg!=='--verify') || (arg==='--verify' && !file))
      throw Error('Usage: node cli.mjs [input.json | --batch | --verify report.json]')
    if(arg==='--verify') {
      if(!verify(read(file))) throw Error('Report differs from replay')
      console.log('Verified')
    } else if(arg==='--batch') console.log(JSON.stringify(read(0).map(solve)))
    else console.log(JSON.stringify(solve(arg?read(arg):regional),null,2))
  } catch(error) {
    console.error(error.message)
    process.exitCode=1
  }
}
