import * as Haptics from 'expo-haptics';
import { create } from 'zustand';

export type ConfirmRequest = { title: string; body?: string; confirmLabel: string; danger?: boolean };
export type MessageKind = 'success' | 'error';

type State = {
  /** The text stays after closing, so the dialog does not turn blank while it fades out. */
  asking: boolean;
  request: (ConfirmRequest & { resolve: (yes: boolean) => void }) | null;
  message: { id: number; text: string; kind: MessageKind } | null;
};

export const useFeedback = create<State>()(() => ({ asking: false, request: null, message: null }));

/** Shows a dialog and resolves to the user's answer. */
export function confirm(request: ConfirmRequest): Promise<boolean> {
  const { asking, request: open } = useFeedback.getState();
  if (asking) open?.resolve(false);
  return new Promise((resolve) => {
    useFeedback.setState({
      asking: true,
      request: {
        ...request,
        resolve: (yes) => {
          useFeedback.setState({ asking: false });
          resolve(yes);
        },
      },
    });
  });
}

let count = 0;

/** A short message at the bottom of the screen, with a light tap from the phone where it has one. */
export function notify(text: string, kind: MessageKind = 'success'): void {
  useFeedback.setState({ message: { id: ++count, text, kind } });
  const type = kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error;
  Haptics.notificationAsync(type).catch(() => {});
}
