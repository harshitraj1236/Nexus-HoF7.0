import { uploadJSONToIPFS, uploadFileToIPFS } from "../utils/pinata.js";

// Generic Error Helper
function createError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function assertGenericUploadAccess(req) {
  if (!req.user) {
    throw createError(401, "Authentication required");
  }

  if (req.user.isBanned) {
    throw createError(403, "User is banned");
  }
}

// 1. JSON Upload (Instructions/Metadata ke liye)
export async function uploadMetadata(req, res) {
  try {
    assertGenericUploadAccess(req)

    const metadata = req.body; 
    if (!metadata || Object.keys(metadata).length === 0) {
      throw createError(400, "Metadata JSON is required");
    }

    // Pinata call for JSON
    const cid = await uploadJSONToIPFS({
      ...metadata,
      uploadedBy: req.user.walletAddress,
      timestamp: new Date().toISOString()
    });

    return res.status(201).json({ cid, url: `ipfs://${cid}` });
  } catch (error) {
    return res.status(error.statusCode || 502).json({
      message: error.message || "Failed to upload metadata",
    });
  }
}

// 2. File Upload (Freelancer Work/Proofs ke liye)
export async function uploadWorkFile(req, res) {
  try {
    assertGenericUploadAccess(req)

    const file = req.file; // Multer se aayega
    if (!file) {
      throw createError(400, "No file provided");
    }

    // Pinata call for Files
    const cid = await uploadFileToIPFS(file.buffer, file.originalname);

    return res.status(201).json({ cid, url: `ipfs://${cid}` });
  } catch (error) {
    return res.status(error.statusCode || 502).json({
      message: error.message || "Failed to upload work file",
    });
  }
}
