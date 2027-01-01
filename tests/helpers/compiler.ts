import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

export interface Sample {
  name: string;
  language: string;
  code: string;
}

/** What the compiler says about pieces of code that use the SDK. Each one is a file of its own. */
export function problemsIn(samples: readonly Sample[]): string[] {
  const files = new Map(samples.map((sample, index) => [join(ROOT, 'tests', `sample-${index}.${sample.language}`), sample]));
  const { config } = ts.readConfigFile(join(ROOT, 'tsconfig.json'), (path) => ts.sys.readFile(path)) as { config: object };
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, ROOT);
  const settings: ts.CompilerOptions = { ...options, noUnusedLocals: false, moduleDetection: ts.ModuleDetectionKind.Force };
  const host = ts.createCompilerHost(settings, true);
  const disk = { ...host };
  host.fileExists = (path) => files.has(path) || disk.fileExists(path);
  host.readFile = (path) => files.get(path)?.code ?? disk.readFile(path);
  host.getSourceFile = (path, version, ...rest) => {
    const sample = files.get(path);
    return sample ? ts.createSourceFile(path, sample.code, version, true) : disk.getSourceFile(path, version, ...rest);
  };
  const program = ts.createProgram([...files.keys(), join(ROOT, 'tests/helpers/docs.d.ts'), join(ROOT, 'src/assets.d.ts')], settings, host);
  return ts.getPreEmitDiagnostics(program).map(({ file, start = 0, messageText }) => {
    const sample = file && files.get(file.fileName);
    const line = file ? file.getLineAndCharacterOfPosition(start).line + 1 : 0;
    return `${sample ? `${sample.name} +${line}` : (file?.fileName ?? '')}: ${ts.flattenDiagnosticMessageText(messageText, ' ')}`;
  });
}
