import { toast } from 'sonner';

export const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard access can be blocked or absent. Never echo keys or prompt text.
    toast.error(
      'Could not copy automatically. Select the text and copy it manually.',
      {
        position: 'bottom-center',
      },
    );
    return false;
  }
};
