import { RouterProvider } from "react-router";
import { useUser } from "./context/currentUser/use-user";
import { NotificationRealtimeProvider } from "./features/realtime/providers/notification-realtime.provider";
import { router } from "./routes";

export default function App() {
  const { currentUser } = useUser();
  return (
    <NotificationRealtimeProvider userId={currentUser?.id ?? null}>
      <RouterProvider router={router} />
    </NotificationRealtimeProvider>
  );
}
