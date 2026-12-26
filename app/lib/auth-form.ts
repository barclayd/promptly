import { useSyncExternalStore } from 'react';
import { type ClientActionFunctionArgs, data, useLocation } from 'react-router';
import { isValidRedirectPath } from './redirect';

const subscribe = () => () => {};

// Browsers carry a fragment across the HTTP redirect to login, but never
// send it to the server. Include it in the return path after hydration.
export const useAuthReturnPath = (value: string | null) => {
  const { hash } = useLocation();
  const fragment = useSyncExternalStore(
    subscribe,
    () => hash,
    () => '',
  );
  if (!value) return null;
  const path = value.includes('#') ? value : value + fragment;
  return isValidRedirectPath(path) ? path : null;
};

export const authFormError = (message: string, status = 503) =>
  data({ errors: { form: [message] } }, { status });

// Preserve the form and the user's destination if the network drops before
// the action responds. React Router handles redirects and cancelled submissions.
export const submitAuthForm = async ({
  serverAction,
  request,
}: ClientActionFunctionArgs) => {
  try {
    return await serverAction();
  } catch (error) {
    if (error instanceof Response || request.signal.aborted) throw error;
    return authFormError(
      'Could not reach Promptly. Check your connection and try again.',
    );
  }
};
