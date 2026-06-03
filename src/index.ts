import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import axios, { AxiosError, AxiosRequestConfig } from "axios";
import { z } from "zod";

// 读取环境变量配置
const BASE_URL = process.env.API_BASE_URL ?? "";
const DEFAULT_HEADERS: Record<string, string> = (() => {
  const raw = process.env.API_DEFAULT_HEADERS;
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    console.error("[mcp-api-caller] API_DEFAULT_HEADERS 解析失败，请配置为 JSON 字符串");
    return {};
  }
})();

// 拼接完整 URL：相对路径自动加上 BASE_URL
function resolveUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  if (!BASE_URL) return url;
  const base = BASE_URL.replace(/\/+$/, "");
  const path = url.startsWith("/") ? url : `/${url}`;
  return `${base}${path}`;
}

// 初始化 MCP 服务（使用新的高级 API）
const server = new McpServer({
  name: "mcp-api-caller",
  version: "1.0.0",
});

console.error(
  `[mcp-api-caller] BASE_URL=${BASE_URL || "(未配置)"}, ` +
  `默认 Headers=${Object.keys(DEFAULT_HEADERS).length} 个`
);

// 注册 call_api 工具
server.registerTool(
  "call_api",
  {
    title: "调用 API",
    description:
      "通用 HTTP API 调用工具。动态构造并发起 HTTP 请求，返回响应结果。" +
      "支持 GET/POST/PUT/DELETE/PATCH 方法，支持 Bearer Token、Basic Auth、自定义 Header 认证方式。" +
      (BASE_URL
        ? `\n当前 BASE_URL=${BASE_URL}，url 参数可传相对路径（如 /v1/evalyear）`
        : ""),
    inputSchema: {
      url: z.string().describe(
        BASE_URL
          ? `请求路径，支持相对路径（如 /v1/evalyear）或完整 URL`
          : `完整的请求 URL，例如 http://localhost:4029/v1/evalyear`
      ),
      method: z
        .enum(["GET", "POST", "PUT", "DELETE", "PATCH"])
        .optional()
        .default("GET")
        .describe("HTTP 请求方法，默认 GET"),
      headers: z
        .record(z.string(), z.string())
        .optional()
        .describe('自定义 HTTP 请求头（键值对），例如 {"Content-Type": "application/json"}'),
      auth: z
        .object({
          type: z
            .enum(["bearer", "basic", "custom-header"])
            .describe("认证类型：bearer(Token) / basic(账号密码) / custom-header(自定义Header)"),
          token: z.string().optional().describe("当 type 为 bearer 时的 Token 字符串"),
          username: z.string().optional().describe("当 type 为 basic 时的用户名"),
          password: z.string().optional().describe("当 type 为 basic 时的密码"),
          customHeaderName: z
            .string()
            .optional()
            .describe("当 type 为 custom-header 时的 Header 键名，如 X-API-Key"),
          customHeaderValue: z
            .string()
            .optional()
            .describe("当 type 为 custom-header 时的 Header 值"),
        })
        .optional()
        .describe("认证配置，支持 bearer / basic / custom-header"),
      data: z
        .any()
        .optional()
        .describe("POST/PUT/PATCH 请求时发送的请求体数据（JSON 对象或数组）"),
      params: z
        .record(z.string(), z.unknown())
        .optional()
        .describe('URL 查询参数（Query Parameters），例如 {"year": 2024}'),
      timeout: z
        .number()
        .optional()
        .default(30000)
        .describe("请求超时时间（毫秒），默认 30000"),
    },
  },
  async ({ url, method, headers, auth, data, params, timeout }) => {
    const finalUrl = resolveUrl(url);

    // 组装 Headers：默认 Headers + 请求 Headers（请求优先）
    const finalHeaders: Record<string, string> = {
      ...DEFAULT_HEADERS,
      ...(headers ?? {}),
    };

    // 处理认证
    let axiosAuth: AxiosRequestConfig["auth"] = undefined;

    if (auth) {
      if (auth.type === "bearer" && auth.token) {
        finalHeaders["Authorization"] = `Bearer ${auth.token}`;
      } else if (auth.type === "basic" && auth.username && auth.password) {
        axiosAuth = { username: auth.username, password: auth.password };
      } else if (
        auth.type === "custom-header" &&
        auth.customHeaderName &&
        auth.customHeaderValue
      ) {
        finalHeaders[auth.customHeaderName] = auth.customHeaderValue;
      }
    }

    try {
      console.error(`[mcp-api-caller] ${method} ${finalUrl}`);

      const response = await axios({
        url: finalUrl,
        method: method as AxiosRequestConfig["method"],
        headers: finalHeaders,
        data,
        params,
        auth: axiosAuth,
        timeout,
      });

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                status: response.status,
                statusText: response.statusText,
                headers: response.headers,
                data: response.data,
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (error) {
      const axiosErr = error as AxiosError;
      const errorInfo = axiosErr.response
        ? {
            status: axiosErr.response.status,
            statusText: axiosErr.response.statusText,
            data: axiosErr.response.data,
          }
        : { message: axiosErr.message, code: axiosErr.code };

      console.error(`[mcp-api-caller] 请求失败:`, axiosErr.message);

      return {
        isError: true,
        content: [
          {
            type: "text" as const,
            text: `请求失败: ${JSON.stringify(errorInfo, null, 2)}`,
          },
        ],
      };
    }
  }
);

// 启动 Stdio 传输
const transport = new StdioServerTransport();
await server.connect(transport);
console.error("[mcp-api-caller] MCP 服务已启动");
