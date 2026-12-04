import { spawnSync } from "node:child_process";
import { extname } from "node:path";
import { ESLint } from "eslint";
import * as prettier from "prettier";
import stylelint from "stylelint";

const result = spawnSync(
  "git",
  ["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"],
  {
    encoding: "buffer",
  },
);
if (result.status !== 0) {
  throw new Error("스테이징된 파일 목록을 읽지 못했다");
}

const paths = result.stdout.toString("utf8").split("\0").filter(Boolean);
let eslint: ESLint | undefined;

for (const path of paths) {
  const info = await prettier.getFileInfo(path, {
    ignorePath: ".prettierignore",
  });
  const checkEslint = extname(path) === ".ts" || extname(path) === ".tsx";
  const checkStylelint =
    /^src\/(pages|widgets|features|entities)\/.*\.css$/.test(path);
  if (
    (info.ignored || !info.inferredParser) &&
    !checkEslint &&
    !checkStylelint
  ) {
    continue;
  }
  const blob = spawnSync("git", ["show", `:${path}`], { encoding: "buffer" });
  if (blob.status !== 0)
    throw new Error(`${path}: 스테이징된 내용을 읽지 못했다`);
  const content = blob.stdout.toString("utf8");

  if (!info.ignored && info.inferredParser) {
    const config = (await prettier.resolveConfig(path)) ?? {};
    if (!(await prettier.check(content, { ...config, filepath: path }))) {
      throw new Error(`${path}: Prettier 포맷 검사가 실패했다`);
    }
  }

  if (checkEslint) {
    eslint ??= new ESLint();
    if (!(await eslint.isPathIgnored(path))) {
      const [lint] = await eslint.lintText(content, { filePath: path });
      if (lint?.errorCount || lint?.warningCount) {
        const formatter = await eslint.loadFormatter("stylish");
        throw new Error(await formatter.format([lint]));
      }
    }
  }

  if (checkStylelint) {
    const lint = await stylelint.lint({ code: content, codeFilename: path });
    if (
      lint.errored ||
      lint.results.some((entry) => entry.warnings.length > 0)
    ) {
      throw new Error(lint.report);
    }
  }
}
