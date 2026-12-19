# Official Node 24.22.3 linux/amd64 image, verified with docker image inspect.
FROM node@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
RUN rm -rf /app/node_modules/ffprobe-static
RUN mkdir /runtime-artifacts

FROM scratch AS decoder-source
# A verified local directory may override only this named context for offline
# builds; the decoder stage below always rechecks the same archive checksum.
ADD --checksum=sha256:1a4d394ae63d190a526cd052eb4415c156b5c5e2df37efab41a7de0b8fde2433 https://ffmpeg.org/releases/ffmpeg-9.1.tar.xz /ffmpeg-9.1.tar.xz

FROM node@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS decoder
RUN apt-get update && apt-get install -y --no-install-recommends gcc make libc6-dev pkg-config xz-utils && rm -rf /var/lib/apt/lists/*
WORKDIR /build
# Official release source, verified separately against FFmpeg's release PGP key.
COPY --from=decoder-source /ffmpeg-9.1.tar.xz ./ffmpeg-9.1.tar.xz
RUN echo "1a4d394ae63d190a526cd052eb4415c156b5c5e2df37efab41a7de0b8fde2433  ffmpeg-9.1.tar.xz" | sha256sum -c - && tar -xf ffmpeg-9.1.tar.xz
WORKDIR /build/ffmpeg-9.1
# No network protocols, external libraries, video decoders or encoders. Native
# audio decoding and astats are required to reject silent/invalid recordings.
RUN ./configure --prefix=/opt/ffprobe --disable-everything --disable-autodetect --disable-doc --disable-debug --disable-network --disable-shared --enable-static --disable-x86asm --enable-ffprobe --disable-ffmpeg --enable-protocol=file --enable-demuxer=wav,ogg,matroska,mov --enable-decoder=aac,aac_fixed,opus,vorbis,flac,alac,pcm_s16le,pcm_s16be,pcm_s24le,pcm_s24be,pcm_s32le,pcm_s32be,pcm_u8,pcm_f32le,pcm_f64le --enable-parser=aac,opus,vorbis,flac --enable-indev=lavfi --enable-filter=amovie,astats,aresample,abuffer,abuffersink,aformat && make -j2 && make install
RUN mkdir -p /opt/ffprobe/share/source && cp COPYING.LGPLv2.1 LICENSE.md /opt/ffprobe/share/source/ && cp /build/ffmpeg-9.1.tar.xz /opt/ffprobe/share/source/ && /opt/ffprobe/bin/ffprobe -buildconf > /opt/ffprobe/share/source/buildconf.txt 2>&1

# Official distroless Node 24.24.0; Google publisher signature verified by Cosign.
FROM gcr.io/distroless/nodejs24-debian13@sha256:5fdb66b60fd1637afb585b529db7d4a3c58df77d6deecae93e6fb918844497fe AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV FFPROBE_PATH=/app/bin/ffprobe
COPY --from=dependencies --chown=65532:65532 /app/node_modules ./node_modules
COPY --from=dependencies --chown=65532:65532 /app/package.json ./package.json
COPY --chown=65532:65532 dist-server/api.mjs dist-server/worker.mjs dist-server/manifest.json ./dist-server/
COPY --from=dependencies --chown=65532:65532 /runtime-artifacts ./artifacts
COPY --from=decoder --chown=65532:65532 /opt/ffprobe/bin/ffprobe ./bin/ffprobe
COPY --from=decoder --chown=65532:65532 /opt/ffprobe/share/source ./licenses/ffmpeg
COPY --chown=65532:65532 infra/production/Dockerfile ./licenses/ffmpeg/Dockerfile
USER 65532:65532
EXPOSE 3100
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:'+(process.env.API_PORT||process.env.PORT||3100)+'/api/ready',{signal:AbortSignal.timeout(4000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
ENTRYPOINT ["/nodejs/bin/node"]
CMD ["dist-server/api.mjs"]
