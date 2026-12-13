# 解析器资源文件说明

本目录存放文档解析（PDF/图片版面分析、OCR、表格识别、中文分词）所需的模型与词典文件，
总体积约 380MB，**不随 Git 仓库分发**。首次运行前请按下列清单准备。

## 资源来源

资源来自开源项目 [RagFlow](https://github.com/infiniflow/ragflow)（Apache-2.0）的发布产物：

- 模型目录：`rag/res/deepdoc/`
- 分词词典：`rag/res/huqie.txt`、`rag/res/huqie.txt.trie`

下载方式（任选其一）：

```bash
# 方式一：稀疏检出 RagFlow 仓库中的资源目录
git clone --depth 1 --filter=blob:none --sparse https://github.com/infiniflow/ragflow.git
cd ragflow
git sparse-checkout set rag/res

# 方式二：直接从 release 页下载模型压缩包后解压到本目录
# https://github.com/infiniflow/ragflow/releases
```

## 需要放置的文件

放到 `res/deepdoc/` 下：

| 文件 | 用途 |
|---|---|
| `det.onnx` | 文本框检测 |
| `rec.onnx` | OCR 文字识别 |
| `tsr.onnx` | 表格结构识别 |
| `layout.onnx` | 通用版面分析（研报 PDF 使用） |
| `layout.paper.onnx` / `layout.manual.onnx` / `layout.laws.onnx` | 论文/手册/法律专用版面模型（可选） |
| `updown_concat_xgb.model` | 版面方向分类（XGBoost，需 xgboost<3） |

放到 `res/` 下：

| 文件 | 用途 |
|---|---|
| `huqie.txt` | 中文分词词频词典 |
| `huqie.txt.trie` | 词典的 Trie 缓存（由分词器首次加载时自动生成，也可直接下载） |

## 目录结构

```
res/
├── README.md            # 本文件
├── huqie.txt
├── huqie.txt.trie
└── deepdoc/
    ├── det.onnx
    ├── rec.onnx
    ├── tsr.onnx
    ├── layout.onnx
    ├── updown_concat_xgb.model
    └── ...
```

注意：容器通过 `./app:/app` 挂载，把文件放到宿主机对应目录后，重启容器即可生效，无需重新构建镜像。
