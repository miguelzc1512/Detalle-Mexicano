import { registerPlugin } from '@capacitor/core';

export interface ARQuickLookPlugin {
  present(options: { url: string }): Promise<void>;
}

export const ARQuickLook = registerPlugin<ARQuickLookPlugin>('ARQuickLook');