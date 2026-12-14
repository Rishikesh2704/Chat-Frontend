import { asyncFunctionWrapper } from "./TryCatch";

const DB_NAME = "Keys";
const DB_VR = 1;

export const generateUserKeyPairs = asyncFunctionWrapper(
  async () => {
    const keyPair = await window.crypto.subtle.generateKey(
      {
        name: "ECDH",
        namedCurve: "P-256",
      },
      true,
      ["deriveKey", "deriveBits"],
    );

    const publicKeyBuffer = await crypto.subtle.exportKey(
      "raw",
      keyPair.publicKey,
    );
    const jwkPrivateKey = await window.crypto.subtle.exportKey(
      "jwk",
      keyPair.privateKey,
    );
    return {
      publicKey: btoa(String.fromCharCode(...new Uint8Array(publicKeyBuffer))),
      privateKey: jwkPrivateKey,
      rawKeyPair: keyPair,
    };
  },
  {
    message: "Error while generating user key pairs",
    defaultValue: {},
  },
);

export const generateKeyFromPassword = asyncFunctionWrapper(
  async (password: string, salt: any = null) => {
    const encodedPassword = new TextEncoder().encode(password);
    const passwordKey = await window.crypto.subtle.importKey(
      "raw",
      encodedPassword,
      "PBKDF2",
      false,
      ["deriveKey"],
    );
    const newSalt = salt || window.crypto.getRandomValues(new Uint8Array(16));
    const masterKey = await window.crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: newSalt,
        iterations: 600000,
        hash: "SHA-256",
      },
      passwordKey,
      {
        name: "AES-GCM",
        length: 256,
      },
      true,
      ["encrypt", "decrypt", "wrapKey", "unwrapKey"],
    );

    return {
      masterKey: masterKey,
      salt: btoa(String.fromCharCode(...newSalt)),
    };
  },
  {
    message: "Error in generating key from password",
    defaultValue: null,
  },
);

export const deriveSharedKey = asyncFunctionWrapper(
  async (recipientPublicKey: string): Promise<CryptoKey | null> => {
    const parsedPublicKey = Uint8Array.from(atob(recipientPublicKey), (c) =>
      c.charCodeAt(0),
    );

    const userPrivateKey = await getPrivateKey();
    const importPublicKey = await window.crypto.subtle.importKey(
      "raw",
      parsedPublicKey,
      {
        name: "ECDH",
        namedCurve: "P-256",
      },
      true,
      [],
    );
    const derivedSecret = await window.crypto.subtle.deriveKey(
      {
        name: "ECDH",
        public: importPublicKey,
      },
      userPrivateKey,
      {
        name: "AES-GCM",
        length: 256,
      },
      true,
      ["encrypt", "decrypt"],
    );
    return derivedSecret;
  },
  {
    message: "Error in deriving shared key",
    defaultValue: null,
  },
);

export const storePrivateKey = (privateKey: CryptoKey) => {
  const req = indexedDB.open(DB_NAME, DB_VR);
  req.onupgradeneeded = () => {
    const db = req.result;
    db.createObjectStore("privateKey", { keyPath: "id" });
  };
  req.onsuccess = () => {
    const db = req.result;
    const transaction = db.transaction("privateKey", "readwrite");
    const store = transaction.objectStore("privateKey");
    store.put({
      id: "user-private-key",
      privateKey: privateKey,
      algorithm: "ECDH",
    });
  };

  req.onerror = () => {
    console.log("Error while storing private key: ", req.error);
    req.error;
  };
};

export const getPrivateKey = (): Promise<CryptoKey> => {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VR);
    req.onsuccess = (e: any) => {
      const db = e.target.result;
      const transaction = db.transaction("privateKey", "readwrite");
      const store = transaction
        .objectStore("privateKey")
        .get("user-private-key");
      store.onsuccess = () => {
        resolve(store.result.privateKey);
      };
      store.onerror = () => reject(store.error);
    };
    req.onerror = () => reject(req.error);
  });
};

export const encryptPrivateKey = asyncFunctionWrapper(async (
  jwkPrivateKey: JsonWebKey,
  masterKey: CryptoKey,
) => {
  const iv = crypto.getRandomValues(new Uint8Array(16));
  const privateKey = await window.crypto.subtle.importKey(
    "jwk",
    jwkPrivateKey,
    {
      name: "ECDH",
      namedCurve: "P-256",
    },
    true,
    ["deriveKey", "deriveBits"],
  );
  const encryptedPrivateKey = await window.crypto.subtle.wrapKey(
    "jwk",
    privateKey,
    masterKey,
    {
      name: "AES-GCM",
      length: 256,
      iv: iv,
    },
  );
  return {
    encryptedPrivateKey: btoa(
      String.fromCharCode(...new Uint8Array(encryptedPrivateKey)),
    ),
    iv: btoa(String.fromCharCode(...new Uint8Array(iv))),
  };
},{
  message: "Error in encrypting private key",
  defaultValue:null,
});

export const decryptEncryptedPrivate = asyncFunctionWrapper(async (
  encryptedPrivateKey: string,
  password: string,
  salt: string,
  iv: string,
) => {
  const saltBuffer = Uint8Array.from(atob(salt), (c) => c.charCodeAt(0));
  const privateKeyArrayBuffer = Uint8Array.from(
    atob(encryptedPrivateKey),
    (c) => c.charCodeAt(0),
  );
  const { masterKey } = await generateKeyFromPassword(password, saltBuffer);
  const ivBuffer = Uint8Array.from(atob(iv), (c) => c.charCodeAt(0));
  const decryptedPrivateKey = await window.crypto.subtle.unwrapKey(
    "jwk",
    privateKeyArrayBuffer,
    masterKey,
    {
      name: "AES-GCM",
      length: 256,
      iv: ivBuffer,
    },
    {
      name: "ECDH",
      namedCurve: "P-256",
    },
    true,
    ["deriveKey", "deriveBits"],
  );
  return decryptedPrivateKey;
}, {
  message:"Error in decrypting encrypted private key", 
  defaultValue:null
});

export const encryptMessage = asyncFunctionWrapper(async (
  message: string,
  recipientPublicKey: string,
) => {
  const encodedMessage = new TextEncoder().encode(message);
  const sharedSecret = await deriveSharedKey(recipientPublicKey);

  if (!sharedSecret || !encodedMessage) return;

  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encrypt = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", length: 256, iv },
    sharedSecret,
    encodedMessage,
  );

  return {
    encryptedMessage: btoa(String.fromCharCode(...new Uint8Array(encrypt))),
    iv: btoa(String.fromCharCode(...new Uint8Array(iv))),
  };
}, { 
  message: "Error in encrypting message",
  defaultValue: null
});

export const encryptFile = asyncFunctionWrapper(async (
  file: File,
  recipientPublicKey: string,
): Promise<Blob | null> => {
  let encodedMessage = new Uint8Array(await file.arrayBuffer());
  const sharedSecret = await deriveSharedKey(recipientPublicKey);
  if (!sharedSecret || !encodedMessage) return null;
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encrypt = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", length: 256, iv },
    sharedSecret,
    encodedMessage,
  );

  const encryptedBlob = new Blob([iv, encrypt], {
    type: "application/octet-stream",
  });

  return encryptedBlob;
},{
  message: "Error in encrypting file", 
  defaultValue:null
} );

export const decryptMessage = asyncFunctionWrapper(async (
  message: string,
  sharedSecret: CryptoKey,
  iv: any,
) => {
    let messageBinaryArray = Uint8Array.from(atob(message), (c) =>
      c.charCodeAt(0),
    );

    const ivArrayBuffer = Uint8Array.from(atob(iv), (c) => c.charCodeAt(0));
    if (!messageBinaryArray) throw new Error("Empty args");
    const decryptedMessage = await window.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        length: 256,
        iv: ivArrayBuffer,
      },
      sharedSecret,
      messageBinaryArray,
    );

    let decodedMessage = new TextDecoder().decode(decryptedMessage);
    return decodedMessage;
}, {
  message: "Error in decrypting message", 
  defaultValue: null
});

export const decryptFile = asyncFunctionWrapper(async (
  fileBuffer: ArrayBuffer,
  sharedSecret: CryptoKey,
): Promise<string | null> => {
    if (!fileBuffer) throw new Error("Empty args");
    const iv = fileBuffer.slice(0, 12);
    const encryptedFile = fileBuffer.slice(12);
    const decryptedFile = await window.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        length: 256,
        iv: iv,
      },
      sharedSecret,
      encryptedFile,
    );

    const decryptedBlob = new Blob([decryptedFile]);
    const imageUrl = URL.createObjectURL(decryptedBlob);
    return imageUrl;
},{
  message: "Error in decrypting file", 
  defaultValue:null,
});
