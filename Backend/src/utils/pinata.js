import axios from "axios"
import FormData from "form-data"

const PINATA_JSON_URL = "https://api.pinata.cloud/pinning/pinJSONToIPFS"
const PINATA_FILE_URL = "https://api.pinata.cloud/pinning/pinFileToIPFS"
const PUBLIC_GATEWAY_BASE_URL = "https://gateway.pinata.cloud/ipfs"

function getPinataAuthHeaders() {
  if (!process.env.PINATA_JWT) {
    throw new Error("PINATA_JWT is not configured")
  }

  return {
    Authorization: `Bearer ${process.env.PINATA_JWT}`,
  }
}

function extractPinataErrorDetails(error) {
  return (
    error?.response?.data ||
    error?.message ||
    "Unknown Pinata API error"
  )
}

export async function uploadJSONToIPFS(metadata) {
  try {
    const response = await axios.post(PINATA_JSON_URL, metadata, {
      headers: {
        ...getPinataAuthHeaders(),
        "Content-Type": "application/json",
      },
      maxBodyLength: Infinity,
    })

    return response.data.IpfsHash
  } catch (error) {
    const errorDetails = extractPinataErrorDetails(error)
    console.error("[pinata] JSON upload failed:", errorDetails)
    throw new Error("Failed to upload JSON to IPFS")
  }
}

export async function uploadFileToIPFS(fileBuffer, fileName) {
  try {
    if (!fileBuffer || !fileName) {
      throw new Error("fileBuffer and fileName are required")
    }

    const formData = new FormData()
    formData.append("file", fileBuffer, fileName)

    const response = await axios.post(PINATA_FILE_URL, formData, {
      headers: {
        ...getPinataAuthHeaders(),
        ...formData.getHeaders(),
      },
      maxBodyLength: Infinity,
    })

    return response.data.IpfsHash
  } catch (error) {
    const errorDetails = extractPinataErrorDetails(error)
    console.error("[pinata] File upload failed:", errorDetails)
    throw new Error("Failed to upload file to IPFS")
  }
}

export function getIPFSGatewayURL(cid) {
  if (!cid) {
    return ""
  }

  return `${PUBLIC_GATEWAY_BASE_URL}/${cid}`
}
