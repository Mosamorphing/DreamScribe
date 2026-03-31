import { Route, Switch } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import AdminLoginPage from "./pages/AdminLoginPage";
import HomePage from "./pages/HomePage";
import ReviewPage from "./pages/ReviewPage";
import NotFound from "./pages/not-found";

function App() {
  return (
    <>
      <Switch>
        <Route path="/" component={HomePage} />
        <Route path="/admin/login" component={AdminLoginPage} />
        <Route path="/review" component={ReviewPage} />
        <Route component={NotFound} />
      </Switch>
      <Toaster />
    </>
  );
}

export default App;
