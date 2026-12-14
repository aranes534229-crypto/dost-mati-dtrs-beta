import { resolve } from "node:path";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import cookieParser from "cookie-parser";
import { config as dotenvConfig } from "dotenv";
import morgan from "morgan";
import { AppModule } from "./app.module";
import { withRateLimit } from "./middleware/rateLimit";

dotenvConfig({ path: resolve(process.cwd(), ".env") });

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  if (process.env.NODE_ENV !== "production") {
    app.use(morgan("dev"));
  }

  app.use(cookieParser());
  const frontendOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors({
    origin: frontendOrigins.length === 1 ? frontendOrigins[0] : frontendOrigins,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.use("/extraction", withRateLimit);
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
