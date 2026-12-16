type errorHandler = {
  message: string;
  onError?: (error:any) => void;
  defaultValue?: any;
};


export const asyncFunctionWrapper = (
  CustomFn: any,
  errorHandler: errorHandler,
  finallyFn?:() => void,
) => {
  return async (...args: any) => {
    try {
      return await CustomFn(...args);
    } catch (error) {
      console.log(`${errorHandler.message}: `, error);
      errorHandler.onError?.(error);
      return errorHandler?.defaultValue || error;
    }finally{
        finallyFn?.();
    }
  };
};

// export const tryCatch = async(fn: any) => {
//   try {
//     const res = await fn();
//     return [res, null];
//   } catch (error) {
//     console.log("Error: ", error);
//     return [null, error];
//   }
// };
