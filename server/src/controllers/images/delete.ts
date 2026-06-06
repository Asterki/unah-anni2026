import { Request, Response, NextFunction } from "express";

const handler = async (
  req: Request<{}, {}, {
    imageId: string;
  }>,
  res: Response<{
    status: "success" | "internal-error";
  }>,
  _next: NextFunction,
) => {
  const { imageId } = req.body;
  try {
    res.status(201).json({
      status: "success",
    });
  } catch (error: unknown) {
    res.status(500).json({
      status: "internal-error",
    });
  }
};

export default handler;
