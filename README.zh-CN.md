# WhichByte

**PNG 的宽度存在哪几个字节里？** 两张正方形图片给出了两个答案。换一张长方形图片，就能检验哪个答案成立。

[在线示例](https://antares-ethan.github.io/whichbyte/) · [使用自己的文件](https://antares-ethan.github.io/whichbyte/#files) · [神秘文件](https://antares-ethan.github.io/whichbyte/#puzzle=428) · [离线压缩包](https://github.com/antares-ethan/whichbyte/releases/download/v0.1.0/whichbyte-0.1.zip) · [English](README.md)

WhichByte 根据示例定位数据文件中的数值字段。给出至少两个文件和各自的已知数值，用新文件检验候选，再复制一段 Python 或 JavaScript 读取函数。所有计算都在本机完成，无需安装依赖、模型或 API 密钥。没有统计追踪，也不会上传文件。打开网页后点击右上角的「中文」。

[![先比较两张正方形 PNG，再用长方形图片排除第二个位置](assets/whichbyte.gif)](https://antares-ethan.github.io/whichbyte/)

## 在终端试用

在仓库根目录用 Node.js 22.15+ 或 24 运行以下命令。

```sh
node whichbyte.cjs --type u32be docs/samples/coast.png 96 docs/samples/alpine.png 192 --test docs/samples/desert.png 513
```

| 偏移 | 96 × 96 | 192 × 192 | 测试文件 513 × 173 | 结果 |
| --- | ---: | ---: | --- | --- |
| `0x10` (16) | 96 | 192 | `00 00 02 01` → 513 | 符合宽度 |
| `0x14` (20) | 96 | 192 | `00 00 00 AD` → 173 | 读出高度 |

[PNG 规范](https://www.w3.org/TR/png-3/#11IHDR)在 IHDR 数据块中定义了这两个字段。示例只限定数值类型为 32 位大端无符号整数，偏移由搜索得出。**去掉 `--type u32be`** 即可查看其他解释。例如，从第 19 字节（从零开始计数）以小端序错位读取，同样符合两张正方形图片，却会把长方形的宽度预测为 1。

去掉末尾的 `513`，可以先预测再验证。命令行以 JSON 输出共同范围、截断标记、匹配总数和各候选的读取结果。`range` 是从零开始的扫描字节数，`total` 始终指训练样本匹配总数。列出的候选中，`test.status` 可能为 `prediction`（预测）、`match`（匹配）、`rejected`（不匹配）、`short`（长度不足）或 `nonfinite`（非有限数）。搜索完成时退出码为 0，包括无匹配或预测错误的情况。输入无效时退出码为 2，错误以 JSON 写入标准错误流。运行 `node whichbyte.cjs --help` 查看类型代码。命令行参数和输出可能出现在终端历史或日志中。

## 使用自己的文件

1. 双击 `docs/index.html`，或解压[离线压缩包](https://github.com/antares-ethan/whichbyte/releases/download/v0.1.0/whichbyte-0.1.zip)后打开 `index.html`。可用 [SHA-256](https://github.com/antares-ethan/whichbyte/releases/download/v0.1.0/SHA256SUMS.txt) 校验。静态页面也支持项目子路径。运行 `node scripts/preview.cjs` 可启动仅提供示例站点的本地预览。
2. 选择「使用我的文件」，拖入 2 到 12 个布局相同的数据文件。分别输入已知数值，至少有两个不同的值。对于 PNG，可用「从 PNG 宽度填充值」检查文件签名、IHDR 长度、类型、校验码和宽度。此功能只用于填写标签，不验证整张图片。可下载 [coast](docs/samples/coast.png)、[alpine](docs/samples/alpine.png) 和 [desert](docs/samples/desert.png) 练习。
3. 另选一个新文件作为测试文件。点击「查找读取方式」，检查不同候选的预测，输入真实值并验证。测试文件不会参与拟合。尽量单独改变目标字段。例如，用大于 65535 的值排除双字节候选。
4. 点击「导出读取代码」，复制或下载当前候选的函数。向 Python 的 `read_field(data)` 传入 bytes，或向 JavaScript 的 `readField(bytes)` 传入 Uint8Array。数据应从原文件的第零字节开始。函数会检查长度和数值是否有限。无法读取或检验失败的候选会禁用导出。「全部清空」移除应用中的文件与结果。

**试试 SQLite 盲测。** 解压[独立测试样例](https://github.com/antares-ethan/whichbyte/releases/download/v0.1.0/WhichByte-blind-tests.zip)。三个空数据库都为这次实验生成，无需提供个人数据。保留「全部类型」和起始字节 `0`，给 `red.sqlite` 填入 `-17`，给 `blue.sqlite` 填入 `1000003`。选择 `green.sqlite` 作为测试文件，先点「查找读取方式」，暂时不要输入真实值。

<details>
<summary>查看预测结果并用 SQLite 验证</summary>

从偏移 60（`0x3C`）按 `i32be` 读取，预测值为 `20261216`。这个位置存放的是 SQLite 的[用户版本号](https://www.sqlite.org/fileformat2.html#user_version_number)。可在解压目录运行 `sqlite3 -readonly green.sqlite 'PRAGMA user_version;'` 验证。

</details>

[第 428 题](https://antares-ethan.github.io/whichbyte/#puzzle=428)在合成记录里埋入海拔和干扰字段。两者都是 16 位小端无符号整数。点击「换一题」改变种子。分享链接的片段只包含一个 0 到 999999999 的整数种子，可以重建同一组记录，并从未解状态开始。

## 如何判断证据

浏览器与命令行使用[同一推断引擎](docs/engine.js)。它逐字节搜索所有示例的共同区间，包括未对齐的位置。每个候选必须符合所有标签，结果按偏移排序并保留并列项。即便只有一个候选通过验证，也可能是巧合。

- 支持 8、16、32 位有符号和无符号整数，以及 IEEE 754 单精度和双精度浮点数。多字节类型均支持大小端。标签为最多 64 个字符的十进制数，可带符号和指数，按有限双精度数解析。拒绝空值、不安全的整数和下溢到零的非零输入。整数类型要求值为范围内的整数。单精度以 `Math.fround(label)` 舍入后精确比较。正负零视为相等。每种读取方式都需要至少两个舍入后仍不同的值。
- 每个文件最多检查 65,536 字节。命令行从零开始，网页可将起点移至 4294967295。文件长度可以不同，共同区间以最短窗口为准。统计区间内所有匹配，只列出并测试前 128 个。需要查看更多位置时，请限定类型或调整起点。
- 工具仅用于自己的数据文件，适合固定偏移的数值。无法推断移动记录、压缩字段、位域、缩放值、文本编码或完整格式。输入只作为字节读取。网页不持久保存文件或标签，运行时不依赖外部资源。可自行选择是否打开 GitHub。
- [SaveDelta](https://github.com/KanadeK/savedelta) 比较应用状态快照，也能按预期数值变化定位字段。[ImHex](https://imhex.werwolv.net/) 提供完整的十六进制编辑环境。WhichByte 专注于多样本拟合、新文件验证和小型读取函数导出。

## 参与贡献

请使用合成数据，并同时提供成功和错误的预测示例。在 [Issue](https://github.com/antares-ethan/whichbyte/issues) 或合并请求中注明布局、预期偏移和复现方法。请保持引擎与具体格式解耦，运行时无需第三方依赖。

```sh
node --test test/*.test.cjs
node scripts/samples.cjs
python3 scripts/package.py
```

测试会在 Node 和 Python 3 中实际执行生成的函数。示例生成脚本绘制原创像素画，重建 PNG 及离线副本。不同版本的 zlib 可能生成不同的压缩字节。打包脚本从同一份源码生成一致的离线压缩包。

[MIT](LICENSE) · © 2026 Ethan Pu
