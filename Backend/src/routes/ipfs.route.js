import { Router } from "express";
import * as ipfsController from "../controllers/ipfs.controller.js";
import authenticateUser from "../middlewares/auth.middleware.js";
import multer from "multer";

const upload = multer(); // Memory storage for small files
const ipfsRouter = Router();

// JSON upload route (Instructions)
ipfsRouter.post("/upload-metadata", authenticateUser, ipfsController.uploadMetadata);

// File upload route (Freelancer Work)
ipfsRouter.post("/upload-work", authenticateUser, upload.single("workFile"), ipfsController.uploadWorkFile);

export default ipfsRouter;