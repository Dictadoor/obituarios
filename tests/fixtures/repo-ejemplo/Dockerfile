FROM node:16-alpine AS build
WORKDIR /app
COPY package.json ./
FROM python:3.8-slim
RUN pip install -r requirements.txt
FROM ubuntu:20.04
