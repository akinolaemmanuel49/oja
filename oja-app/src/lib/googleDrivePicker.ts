import { uploadImageToCloudinary } from "./cloudinaryUpload";

interface LoadedScriptElement extends HTMLScriptElement {
  _loaded?: boolean;
}

interface GoogleTokenResponse {
  access_token?: string;
}

interface GooglePickerDoc {
  id?: string;
  name?: string;
  mimeType?: string;
  url?: string;
  embedUrl?: string;
  thumbnailUrl?: string;
}

interface GooglePickerCallbackData {
  action?: string;
  docs?: GooglePickerDoc[];
}

interface GooglePickerDocsView {
  setIncludeFolders: (include: boolean) => GooglePickerDocsView;
  setMimeTypes: (mimeTypes: string) => GooglePickerDocsView;
}

interface GooglePickerBuilder {
  addView: (view: GooglePickerDocsView) => GooglePickerBuilder;
  enableFeature: (feature: string) => GooglePickerBuilder;
  setOAuthToken: (token: string) => GooglePickerBuilder;
  setDeveloperKey: (key: string) => GooglePickerBuilder;
  setAppId: (appId: string) => GooglePickerBuilder;
  setOrigin: (origin: string) => GooglePickerBuilder;
  setCallback: (cb: (data: GooglePickerCallbackData) => void) => GooglePickerBuilder;
  build: () => { setVisible: (visible: boolean) => void };
}

interface GoogleApiWindow extends Window {
  gapi: {
    load: (api: string, callback: () => void) => void;
  };
  google: {
    accounts: {
      oauth2: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          callback: (tokenResponse: GoogleTokenResponse) => void;
        }) => { requestAccessToken: (opts: { prompt: string }) => void };
      };
    };
    picker: {
      DocsView: new () => GooglePickerDocsView;
      PickerBuilder: new () => GooglePickerBuilder;
      Action: { PICKED: string; CANCEL: string };
      Feature: { MULTISELECT_ENABLED: string };
    };
  };
}

export function isGoogleDrivePickerEnabled(): boolean {
  return import.meta.env.VITE_ENABLE_GOOGLE_DRIVE_PICKER === "true";
}

export function isGoogleDriveConfigured(): boolean {
  return (
    Boolean((import.meta.env.VITE_GOOGLE_DRIVE_CLIENT_ID ?? "").trim()) &&
    Boolean((import.meta.env.VITE_GOOGLE_API_KEY ?? "").trim())
  );
}

function loadScript(src: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector(
      `script[src="${src}"]`,
    ) as LoadedScriptElement | null;
    if (existing) {
      if (existing._loaded) return resolve();
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () =>
        reject(new Error("Failed to load Google API")),
      );
      return;
    }
    const s = document.createElement("script") as LoadedScriptElement;
    s.src = src;
    s.async = true;
    s.defer = true;
    s.onload = () => {
      s._loaded = true;
      resolve();
    };
    s.onerror = () => reject(new Error("Failed to load Google API"));
    document.body.appendChild(s);
  });
}

async function resolveDocToPublicUrl(
  doc: GooglePickerDoc,
  accessToken: string,
): Promise<string | null> {
  if (doc.id) {
    try {
      const resp = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(doc.id)}?alt=media`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      if (resp.ok) {
        const blob = await resp.blob();
        const fileName = doc.name || `drive-image-${doc.id}.png`;
        const file = new File([blob], fileName, {
          type: doc.mimeType || blob.type || "image/png",
        });
        return await uploadImageToCloudinary(file);
      }
    } catch {
      // Fall back to Drive URL below if CORS/network prevents media fetch
    }
  }
  return doc.url || doc.embedUrl || doc.thumbnailUrl || null;
}

export async function pickImagesFromGoogleDrive(options?: {
  multiple?: boolean;
}): Promise<string[]> {
  const clientId = (import.meta.env.VITE_GOOGLE_DRIVE_CLIENT_ID ?? "").trim();
  const apiKey = (import.meta.env.VITE_GOOGLE_API_KEY ?? "").trim();
  const appId = clientId.split("-")[0]?.trim();

  if (!clientId || !apiKey) {
    throw new Error(
      "Set VITE_GOOGLE_DRIVE_CLIENT_ID and VITE_GOOGLE_API_KEY in your app env.",
    );
  }

  await Promise.all([
    loadScript("https://apis.google.com/js/api.js"),
    loadScript("https://accounts.google.com/gsi/client"),
  ]);

  const gWin = window as unknown as GoogleApiWindow;
  await new Promise<void>((resolve) => gWin.gapi.load("picker", resolve));

  return await new Promise<string[]>((resolve, reject) => {
    const tokenClient = gWin.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "https://www.googleapis.com/auth/drive.readonly",
      callback: (tokenResponse: GoogleTokenResponse) => {
        const accessToken = tokenResponse?.access_token;
        if (!accessToken) {
          reject(new Error("Google Drive authorization failed"));
          return;
        }

        const view = new gWin.google.picker.DocsView()
          .setIncludeFolders(false)
          .setMimeTypes(
            "image/png,image/jpeg,image/jpg,image/webp,image/gif,image/svg+xml",
          );

        const pickerBuilder = new gWin.google.picker.PickerBuilder()
          .addView(view)
          .setOAuthToken(accessToken)
          .setDeveloperKey(apiKey)
          .setOrigin(window.location.origin);

        if (options?.multiple && gWin.google.picker.Feature?.MULTISELECT_ENABLED) {
          pickerBuilder.enableFeature(
            gWin.google.picker.Feature.MULTISELECT_ENABLED,
          );
        }
        if (appId && /^\d+$/.test(appId)) {
          pickerBuilder.setAppId(appId);
        }

        const picker = pickerBuilder
          .setCallback((data: GooglePickerCallbackData) => {
            if (data.action === gWin.google.picker.Action.PICKED) {
              const docs = data.docs ?? [];
              void Promise.all(
                docs.map((doc) => resolveDocToPublicUrl(doc, accessToken)),
              )
                .then((urls) =>
                  resolve(urls.filter((u): u is string => Boolean(u))),
                )
                .catch(reject);
            } else if (data.action === gWin.google.picker.Action.CANCEL) {
              resolve([]);
            }
          })
          .build();

        picker.setVisible(true);
      },
    });
    tokenClient.requestAccessToken({ prompt: "consent" });
  });
}
