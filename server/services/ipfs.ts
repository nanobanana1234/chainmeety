import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const PINATA_JWT = process.env.PINATA_JWT;
const NFT_STORAGE_TOKEN = process.env.NFT_STORAGE_TOKEN;

interface PinOptions {
  filename?: string;
  folder?: string;
}

export async function pinJSONToIPFS(payload: Record<string, any>, options: PinOptions = {}) {
  if (PINATA_JWT) {
    const response = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: PINATA_JWT,
      },
      body: JSON.stringify({
        pinataContent: payload,
        pinataMetadata: {
          name: options.filename || `chainmeet-event-${Date.now()}`,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Pinata upload failed: ${response.statusText}`);
    }

    const data = await response.json();
    return {
      uri: `ipfs://${data.IpfsHash}`,
      provider: "pinata",
    };
  }

  if (NFT_STORAGE_TOKEN) {
    const response = await fetch("https://api.nft.storage/upload", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${NFT_STORAGE_TOKEN}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`NFT.storage upload failed: ${response.statusText}`);
    }

    const data = await response.json();
    const cid = data.value?.cid;
    return {
      uri: `ipfs://${cid}`,
      provider: "nft.storage",
    };
  }

  const metadataId = crypto.randomUUID();
  const folder = options.folder || path.join(process.cwd(), "storage", "metadata");
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, `${metadataId}.json`), JSON.stringify(payload, null, 2), "utf-8");

  return {
    uri: `/metadata/${metadataId}.json`,
    provider: "local",
  };
}

