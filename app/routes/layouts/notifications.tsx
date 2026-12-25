import { Outlet } from 'react-router';
import { Toaster } from '~/components/ui/sonner';

const NotificationsLayout = () => (
  <>
    <Outlet />
    <Toaster />
  </>
);

export default NotificationsLayout;
