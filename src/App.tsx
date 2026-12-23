import { createBrowserRouter, RouterProvider } from "react-router";

import ProtectedRoute from "./lib/protectedRoute.tsx";
import { lazy } from "react";
import BoundaryWrapper from "./lib/Boundary/BoundaryWrapper.tsx";

const Home = lazy(() => import("./components/Home/Home.tsx"));
const Login = lazy(() => import("./components/Auth/Login.tsx"));
const SignUp = lazy(() => import("./components/Auth/SignUp.tsx"));
const Account = lazy(() => import("./components/Account/Account.tsx"));

function App() {
  const routes = createBrowserRouter([
    {
      path: "/",
      element: <ProtectedRoute />,
      children: [
        {
          path: "/",
          element: <Home />,
        },
        {
          path: "/account",
          element: (
            <BoundaryWrapper  resetFunction={() => window.location.reload()}>
              <Account />
            </BoundaryWrapper>
          ),
        },
      ],
    },
    {
      path: "/authentication/signUp",
      element: (
        <BoundaryWrapper resetFunction={() => window.location.reload()}>
          <SignUp />
        </BoundaryWrapper>
      ),
    },
    {
      path: "/authentication/login",
      element: (
        <BoundaryWrapper resetFunction={() => window.location.reload()}>
          <Login />
        </BoundaryWrapper>
      ),
    },
  ]);

  return (
    <main>
      <RouterProvider router={routes} />
    </main>
  );
}

export default App;
