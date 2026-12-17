FROM python:3.12-slim
WORKDIR /app
COPY backend/server.py /app/backend/server.py
COPY public /app/public
# Fotos, retratos e o banco ficam fora da imagem: monte-os em /data (volume privado).
RUN mkdir -p /data/private-gallery /data/gift-portraits && chown -R 10001:10001 /data /app
USER 10001:10001
ENV SCB_PUBLIC_DIR=/app/public SCB_DB=/data/rooms.sqlite3 SCB_GALLERY_DIR=/data/private-gallery SCB_PORTRAITS_DIR=/data/gift-portraits SCB_BIND=0.0.0.0 PORT=8000
EXPOSE 8000
CMD ["python", "backend/server.py"]
