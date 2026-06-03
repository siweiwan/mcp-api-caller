# mcp-api-caller

通用 HTTP API 调用 MCP 服务。让 AI 能够动态构造并发起 HTTP 请求，获取接口返回结果。

适用于配合 API 文档工具（如 Apifox MCP）使用：AI 先查文档了解接口定义，再通过本服务发起真实请求并拿到响应数据。

## 功能特性

- **全方法支持**：`GET` / `POST` / `PUT` / `DELETE` / `PATCH`
- **多种认证方式**：Bearer Token、Basic Auth、自定义 Header
- **灵活的参数传递**：Query 参数、JSON Body（对象/数组）、自定义 Headers
- **环境变量预配置**：通过 `API_BASE_URL` 和 `API_DEFAULT_HEADERS` 省去重复传参
- **超时控制**：可配置，默认 30 秒
- **完整响应信息**：返回 HTTP 状态码、状态文本、响应头和响应体

## 快速开始

### 1. 安装

```bash
git clone <仓库地址>
cd mcp-api-caller
npm install
npm run build
```

### 2. 注册到 MCP 客户端

在 MCP 配置文件（如 Qoder 的 `mcp.json`）中添加：

```json
{
  "mcp-api-caller": {
    "command": "node",
    "args": ["/绝对路径/mcp-api-caller/dist/index.js"],
    "env": {
      "API_BASE_URL": "http://localhost:4029",
      "API_DEFAULT_HEADERS": "{\"Authorization\": \"your-jwt-token\"}"
    }
  }
}
```

### 3. 开始使用

配置完成后，AI 即可直接调用：

```
帮我查询 /v1/evalyear 接口
```

AI 会自动构造请求并返回结果，无需手动填写完整 URL 和认证信息。

## 环境变量

| 变量名 | 必填 | 说明 |
|--------|:----:|------|
| `API_BASE_URL` | 否 | 接口基础地址。配置后 `url` 参数可传相对路径（如 `/v1/users`），服务会自动拼接为完整 URL |
| `API_DEFAULT_HEADERS` | 否 | JSON 字符串格式的默认请求头。每次请求自动带上，调用时传的 `headers` 可覆盖同名 Header |

**`API_DEFAULT_HEADERS` 配置格式：**

环境变量必须是 **JSON 字符串**，不能是 JSON 对象。在 MCP 配置中的写法：

```json
"API_DEFAULT_HEADERS": "{\"Authorization\": \"your-token\", \"X-Tenant-Id\": \"my-tenant\"}"
```

> 注意：值是一个转义后的字符串，不是对象。写成对象格式会导致启动报错。

## 工具参数

### `call_api`

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|:----:|--------|------|
| `url` | string | 是 | — | 请求地址。支持完整 URL 或相对路径（需配置 `API_BASE_URL`） |
| `method` | string | 否 | `GET` | HTTP 方法：`GET` / `POST` / `PUT` / `DELETE` / `PATCH` |
| `headers` | object | 否 | `{}` | 自定义请求头（键值对）。会与 `API_DEFAULT_HEADERS` 合并，同名 Header 以本次传入为准 |
| `auth` | object | 否 | — | 认证配置，详见下方认证方式说明 |
| `data` | any | 否 | — | 请求体数据（JSON 对象、数组均可），用于 POST / PUT / PATCH |
| `params` | object | 否 | `{}` | URL 查询参数，自动拼接到 URL 后面（如 `?key=value`） |
| `timeout` | number | 否 | `30000` | 请求超时时间（毫秒） |

### 认证方式（`auth` 参数）

**Bearer Token：**

```json
{
  "type": "bearer",
  "token": "your-token-string"
}
```

自动添加 `Authorization: Bearer your-token-string` 请求头。

**Basic Auth：**

```json
{
  "type": "basic",
  "username": "admin",
  "password": "123456"
}
```

**自定义 Header：**

```json
{
  "type": "custom-header",
  "customHeaderName": "X-API-Key",
  "customHeaderValue": "your-api-key"
}
```

## 调用示例

### 最简调用（配置了环境变量）

```json
{
  "url": "/v1/evalyear"
}
```

### GET 请求 + 查询参数

```json
{
  "url": "/v1/task",
  "method": "GET",
  "params": {
    "year": 2024,
    "status": "active",
    "page": 1,
    "pageSize": 20
  }
}
```

### POST 请求 + JSON Body

```json
{
  "url": "/v1/user",
  "method": "POST",
  "data": {
    "name": "张三",
    "phone": "13800138000",
    "roles": ["admin", "editor"]
  }
}
```

### 临时覆盖认证

```json
{
  "url": "http://other-server:8080/api/data",
  "method": "GET",
  "auth": {
    "type": "bearer",
    "token": "different-token"
  }
}
```

### PUT 请求 + 自定义 Header

```json
{
  "url": "/v1/score_info",
  "method": "PUT",
  "headers": {
    "X-Request-Id": "req-001"
  },
  "data": {
    "status": "closed"
  }
}
```

### DELETE 请求

```json
{
  "url": "/v1/ind/123",
  "method": "DELETE"
}
```

## 响应格式

**成功响应：**

```json
{
  "status": 200,
  "statusText": "OK",
  "headers": {
    "content-type": "application/json; charset=utf-8",
    "content-length": "446"
  },
  "data": {
    "code": 200,
    "message": "success",
    "data": { ... }
  }
}
```

**请求失败：**

```json
{
  "status": 401,
  "statusText": "Unauthorized",
  "data": {
    "code": 401,
    "message": "没有访问权限"
  }
}
```

**网络错误（服务未启动等）：**

```json
{
  "message": "connect ECONNREFUSED 127.0.0.1:4029",
  "code": "ECONNREFUSED"
}
```

## 开发

```bash
# 编译
npm run build

# 编译并启动（用于调试）
npm run dev

# 仅启动（需先 build）
npm start
```

## 技术栈

| 依赖 | 用途 |
|------|------|
| `@modelcontextprotocol/sdk` | MCP 协议实现，使用 `McpServer` 高级 API |
| `axios` | HTTP 客户端 |
| `zod` | 工具参数校验 |
| TypeScript + ESM | 类型安全的模块化开发 |

## 常见问题

**Q: 返回 `ECONNREFUSED` 怎么办？**
A: 本地 API 服务未启动，或端口号不正确。先用 `curl http://localhost:端口/接口` 确认服务可达。

**Q: 返回 `401 没有访问权限`？**
A: Token 过期或无效。重新获取有效 Token，更新 `API_DEFAULT_HEADERS` 中的 Authorization 值，并重启 MCP 服务（修改环境变量后需要重启才生效）。

**Q: 修改了 `API_BASE_URL` 后不生效？**
A: 环境变量在 MCP 服务启动时读取，修改后需重启服务。

**Q: 请求头中 `API_DEFAULT_HEADERS` 和调用时传的 `headers` 冲突？**
A: 调用时传的 `headers` 优先级更高，会覆盖同名的默认 Header。
