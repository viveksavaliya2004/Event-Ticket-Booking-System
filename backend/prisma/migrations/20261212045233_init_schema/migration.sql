-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EventCategory" AS ENUM ('CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE', 'OTHER');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL,
    "event_code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT NOT NULL,
    "venue" VARCHAR(150) NOT NULL,
    "category" "EventCategory" NOT NULL,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ticket_price" DECIMAL(10,2) NOT NULL,
    "total_seats" INTEGER NOT NULL,
    "available_seats" INTEGER NOT NULL,
    "image_url" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "tickets" INTEGER NOT NULL,
    "price_per_ticket" DECIMAL(10,2) NOT NULL,
    "total_price" DECIMAL(12,2) NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
    "booked_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelled_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "events_event_code_key" ON "events"("event_code");

-- CreateIndex
CREATE INDEX "events_starts_at_idx" ON "events"("starts_at");

-- CreateIndex
CREATE INDEX "events_category_idx" ON "events"("category");

-- CreateIndex
CREATE INDEX "events_ticket_price_idx" ON "events"("ticket_price");

-- CreateIndex
CREATE INDEX "bookings_user_id_booked_at_idx" ON "bookings"("user_id", "booked_at" DESC);

-- CreateIndex
CREATE INDEX "bookings_event_id_idx" ON "bookings"("event_id");

-- CreateIndex
CREATE INDEX "bookings_status_idx" ON "bookings"("status");

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CheckConstraints (defense-in-depth at database level)
ALTER TABLE "events"
  ADD CONSTRAINT "events_ticket_price_non_negative" CHECK ("ticket_price" >= 0),
  ADD CONSTRAINT "events_total_seats_non_negative" CHECK ("total_seats" >= 0),
  ADD CONSTRAINT "events_available_seats_non_negative" CHECK ("available_seats" >= 0),
  ADD CONSTRAINT "events_available_lte_total_seats" CHECK ("available_seats" <= "total_seats");

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_tickets_at_least_one" CHECK ("tickets" >= 1),
  ADD CONSTRAINT "bookings_price_per_ticket_non_negative" CHECK ("price_per_ticket" >= 0),
  ADD CONSTRAINT "bookings_total_price_matches_qty" CHECK ("total_price" = "price_per_ticket" * "tickets"),
  ADD CONSTRAINT "bookings_cancelled_at_matches_status" CHECK (("status" = 'CANCELLED') = ("cancelled_at" IS NOT NULL));

-- Case-insensitive partial text search trigram indexes
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "events_name_trgm_idx" ON "events" USING GIN ("name" gin_trgm_ops);
CREATE INDEX "events_venue_trgm_idx" ON "events" USING GIN ("venue" gin_trgm_ops);

