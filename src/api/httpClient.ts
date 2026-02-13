/**
 * HTTP Client
 * Centralized HTTP request handling
 */

export interface HTTPResponse<T> {
  data: T;
  status: number;
}

export class HTTPError extends Error {
  constructor(
    public status: number,
    public statusText: string,
    public responseText: string,
    public responseJson?: any
  ) {
    super(`HTTP ${status}: ${statusText}`);
    this.name = 'HTTPError';
  }
}

const MAX_RETRIES = 2; // total attempts = 1 + MAX_RETRIES
const RETRY_BASE_DELAY_MS = 400;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * POST JSON to URL with headers
 * Throws HTTPError for non-2xx responses
 */
export async function postJSON<T>(
  url: string,
  body: any,
  headers: Record<string, string>
): Promise<HTTPResponse<T>> {
  let attempt = 0;
  while (attempt <= MAX_RETRIES) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify(body),
      });

      const responseText = await response.text();
      let responseJson: any = null;
      
      try {
        responseJson = JSON.parse(responseText);
      } catch {
        // Not JSON, keep as text
      }

      if (!response.ok) {
        const httpError = new HTTPError(
          response.status,
          response.statusText,
          responseText,
          responseJson
        );

        // Retry only transient server-side failures.
        const isRetryableStatus = response.status >= 500 && response.status < 600;
        if (isRetryableStatus && attempt < MAX_RETRIES) {
          const delay = RETRY_BASE_DELAY_MS * Math.pow(2, attempt);
          await sleep(delay);
          attempt += 1;
          continue;
        }

        throw httpError;
      }

      return {
        data: (responseJson || responseText) as T,
        status: response.status,
      };
    } catch (error) {
      const isHTTPError = error instanceof HTTPError;
      if (isHTTPError) {
        throw error;
      }

      // Retry network failures; fail fast after max retries.
      if (attempt < MAX_RETRIES) {
        const delay = RETRY_BASE_DELAY_MS * Math.pow(2, attempt);
        await sleep(delay);
        attempt += 1;
        continue;
      }

      throw new Error(`Network error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // Unreachable, keeps TS exhaustive and return-safe.
  throw new Error('Unexpected retry loop exit');
}

