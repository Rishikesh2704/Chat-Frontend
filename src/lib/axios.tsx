import type { BaseQueryFn } from "@reduxjs/toolkit/query";
import axios, { type AxiosRequestConfig } from "axios";

const axiosInstance = axios.create({
  baseURL: `${import.meta.env.VITE_API}`,
  withCredentials: true,
});

let isRefreshing = false;
let fetchingRefresh:any = null
export async function getRefreshToken() {
  if (isRefreshing) {
    return fetchingRefresh;
  }
  try {
    isRefreshing = true;
    fetchingRefresh = await axios.get(`${import.meta.env.VITE_API}/auth/refresh`, {
      withCredentials: true,
    });
  } catch (error) {
    console.log("Get refresh token error: ", error);
  } finally {
    isRefreshing = false;
  }
}

axiosInstance.interceptors.response.use(
  async (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (!originalRequest) return error;
    if (error.response.status === 403 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        // const res =await axios.get(`${originalRequest.baseURL}/auth/refresh`, {
        //   withCredentials: true,
        // });
        await getRefreshToken();
        return axiosInstance(originalRequest);
      } catch (err: any) {
        console.log(err.response);
        return Promise.reject(err);
      }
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
  async ({ url, method, data, params }) => {
    try {
      const result = await axiosInstance({ url, method, data, params });
      return {
        data: result?.data,
      };
    } catch (error: any) {
      return { error: error.response.data };
    }
  };

export default axiosInstance;
