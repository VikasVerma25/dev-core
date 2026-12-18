// What happens when the runtime starts a script entrypoint? execve rules (a script runs via the interpreter named on its
// #! line), checked against recordings on Docker 29.10.2 (model.test.ts).
export interface Script {
  eol: 'lf' | 'crlf'
  shebang: '/bin/sh' | '/bin/bash' // alpine has /bin/sh, not /bin/bash
  executable: boolean
  via: 'exec' | 'sh' // ENTRYPOINT ["/entrypoint.sh"] or ENTRYPOINT ["sh", "/entrypoint.sh"]
}
export interface Outcome { output: string; exit: number; why: string }

const HAS = ['/bin/sh']

export function start(s: Script): Outcome {
  if (s.via === 'sh') {
    // sh reads the file itself: no shebang, no exec bit needed; every line keeps its \r
    return s.eol === 'crlf'
      ? { output: 'starting tally\\r', exit: 0, why: 'sh ignores the #! line and runs the text. Each line keeps a trailing \\r: invisible in a terminal, but it ends up in paths, ports and comparisons.' }
      : { output: 'starting tally', exit: 0, why: 'sh reads the file directly; the #! line is just a comment to it.' }
  }
  if (!s.executable)
    return { output: 'exec: "/entrypoint.sh": permission denied', exit: 126, why: 'The file lacks the execute bit, so the kernel refuses to run it. (Recorded in the docker run unit, with another file.)' }
  if (s.eol === 'crlf')
    return { output: 'exec /entrypoint.sh: no such file or directory', exit: 255, why: 'The #! line ends in \\r, so the kernel looks for an interpreter called "/bin/sh\\r". That file does not exist, and the error names the script.' }
  if (!HAS.includes(s.shebang))
    return { output: 'exec /entrypoint.sh: no such file or directory', exit: 255, why: `${s.shebang} is not in the image. The same message: the missing file is the interpreter, not the script.` }
  return { output: 'starting tally', exit: 0, why: 'LF line endings, an interpreter that exists, and the execute bit.' }
}
