import { Express } from "express"

import ImagesRouter from "./images.js"

const loadRoutes = (app: Express) => {
  app.use('/api/images', ImagesRouter);

  console.log("[ROUTES] Routes loaded");
}

export { loadRoutes }