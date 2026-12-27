"use client";

import { useRef, useState } from "react";

import { Typography } from "@ovr/ui/components/typography";

export type VideoPlayerProps = {
  videoPath: string | null;
  posterPath: string | null;
  label: string;
};

export const VideoPlayer = ({ videoPath, posterPath, label }: VideoPlayerProps) => {
  const resumeFrom = useRef<number | null>(null);
  const isPlaying = useRef(false);
  const [failed, setFailed] = useState(false);

  if (!videoPath || failed) {
    return (
      <div className="flex aspect-video w-full items-center justify-center">
        <Typography variant="caption">{failed ? "failed to load video" : "no video"}</Typography>
      </div>
    );
  }

  return (
    <video
      src={videoPath}
      poster={posterPath ?? undefined}
      aria-label={label}
      controls
      muted
      playsInline
      preload="metadata"
      className="aspect-video w-full object-contain"
      onPlay={() => {
        isPlaying.current = true;
      }}
      onPause={() => {
        isPlaying.current = false;
      }}
      onError={({ currentTarget: video }) => {
        if (resumeFrom.current !== null || video.readyState === HTMLMediaElement.HAVE_NOTHING) {
          setFailed(true);
          return;
        }

        resumeFrom.current = video.currentTime;
        video.load();
      }}
      onLoadedMetadata={({ currentTarget: video }) => {
        if (resumeFrom.current === null) {
          return;
        }

        video.currentTime = resumeFrom.current;
        resumeFrom.current = null;
        if (isPlaying.current) {
          void video.play();
        }
      }}
    />
  );
};
