# OCR 模型

| 文件 | 模型 | 许可 |
| --- | --- | --- |
| `ppocrv6_det_small.onnx` | PaddleOCR PP-OCRv6 small 文本检测（ONNX，来自 RapidOCR 3.10.0 发布包） | Apache-2.0 |
| `ppocrv6_rec_small.onnx` | PaddleOCR PP-OCRv6 small 文本识别（ONNX，同上） | Apache-2.0 |
| `ppocrv6_keys.txt` | 识别模型自带的字表（从 ONNX 元数据 `character` 导出） | Apache-2.0 |

SHA-256：det `090f04abcd9d9a7498bc4ebf677e4cb9bdce1fe4197ddb7e529f1ef44e1ff94f`，rec `6f327246b50388f3c176ae304bd95767ea6dc0c9ae92153ef8cbe210b3c14884`。
上游：<https://github.com/PaddlePaddle/PaddleOCR>、<https://github.com/RapidAI/RapidOCR>（国内镜像：ModelScope `RapidAI/RapidOCR`）。
