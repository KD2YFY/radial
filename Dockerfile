FROM python:3.13-slim
WORKDIR /app
COPY radial ./radial
RUN useradd --system radial && mkdir /data && chown radial /data
USER radial
ENV RADIAL_HOST=0.0.0.0 RADIAL_DB=/data/radial.db PYTHONUNBUFFERED=1
VOLUME /data
EXPOSE 8073
# Python turns SIGINT into a clean exit, which saves the latest history.
STOPSIGNAL SIGINT
HEALTHCHECK --interval=60s --timeout=5s --start-period=20s CMD ["python", "-c", "import os, urllib.request as r; r.urlopen('http://127.0.0.1:' + os.environ.get('RADIAL_PORT', '8073') + '/api/status', timeout=4)"]
CMD ["python", "-m", "radial"]
