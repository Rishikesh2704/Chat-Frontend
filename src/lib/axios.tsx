import type { BaseQueryFn } from "@reduxjs/toolkit/query";
import axios, { type AxiosRequestConfig } from "axios";
import { toast } from "react-toastify";

const axiosInstance = axios.create({
  baseURL: `${import.meta.env.VITE_API}`,
  withCredentials: true,
});

let fetchingRefresh: any = null;
let refreshDelay = 3000;
let refreshedAt = 0;

const retryStatus = [401, 408, "Network Error"];
const requestMethod = ["post", "put"];
const MAX_RETRIES = 3;
export async function getRefreshToken() {
  if (fetchingRefresh) return fetchingRefresh;
  if (Date.now() - refreshedAt < refreshDelay) {
    return;
  }
  fetchingRefresh = axios
    .get(`${import.meta.env.VITE_API}/auth/refresh`, {
      withCredentials: true,
    })
    .then(() => {
      refreshedAt = Date.now();
    })
    .finally(() => (fetchingRefresh = null));
  return fetchingRefresh;
}

axiosInstance.interceptors.response.use(
  async (response) => response,
  async (error) => {
    const originalRequest = error.config;
    originalRequest.retryCount = originalRequest.retryCount ?? 0;

    if (!originalRequest) {
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      await getRefreshToken();
      return axiosInstance(originalRequest);
    }

    if (
      (retryStatus.includes(error.response?.status || error.message) ||
        error.response?.status >= 500) &&
      !requestMethod.includes(originalRequest.method)
    ) {
      if (originalRequest.retryCount > 0) {
        toast(`Retrying request - Retried: ${originalRequest.retryCount}`, {
          position: "bottom-right",
        });
      }
      
      if (originalRequest.retryCount >= MAX_RETRIES) {
        return Promise.reject(error);
      }

      originalRequest.retryCount += 1;
      const delay = 1000 * 2 ** originalRequest.retryCount;
      await new Promise((resolve) => setTimeout(resolve, delay));
      return axiosInstance(originalRequest);
    }
    return Promise.reject(error);
  },
);

export const axiosBaseQuery =
  (): BaseQueryFn<{
    url: string;
    method: AxiosRequestConfig["method"];
    data?: AxiosRequestConfig["data"];
    params?: AxiosRequestConfig["params"];
  }> =>
  async ({ url, method, data, params }, api) => {
    try {
      const result = await axiosInstance({ url, method, data, params, signal:api.signal });
      return {
        data: result?.data,
      };
    } catch (error: any) {
      console.log("Redux-Api error:", error.response?.data);
      return { error: error.response?.data };
    }
  };

export default axiosInstance;
