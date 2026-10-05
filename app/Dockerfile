# Multi-stage build for SecOps-Tracker Go service
FROM golang:1.21-alpine AS builder
WORKDIR /app
COPY src/ .
RUN go mod init secops-tracker || true
RUN CGO_ENABLED=0 GOOS=linux go build -o secops-tracker main.go

FROM alpine:3.19
WORKDIR /root/
COPY --from=builder /app/secops-tracker .
EXPOSE 8080
CMD ["./secops-tracker"]
