import { beforeEach, vi } from "vitest";

import { describe, expect, fireEvent, it, render, screen } from "@/test-utils";

import { VideoPlayer } from "../VideoPlayer";

const renderPlayer = () => {
  render(<VideoPlayer videoPath="/video.webm" posterPath="/end.png" label="video of checkout" />);
  return screen.getByLabelText<HTMLVideoElement>("video of checkout");
};

describe("VideoPlayer", () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, "load").mockReturnValue();
  });

  it("should show the video with its preview", () => {
    const video = renderPlayer();

    expect(video).toHaveAttribute("src", "/video.webm");
    expect(video).toHaveAttribute("poster", "/end.png");
  });

  it("should say the video failed when it never loads", () => {
    fireEvent.error(renderPlayer());

    expect(screen.getByText("failed to load video")).toBeVisible();
  });

  it("should carry on from the same place when its link expires", () => {
    const video = renderPlayer();
    vi.spyOn(video, "readyState", "get").mockReturnValue(HTMLMediaElement.HAVE_METADATA);
    video.currentTime = 12;

    fireEvent.error(video);
    video.currentTime = 0;
    fireEvent.loadedMetadata(video);

    expect(video.load).toHaveBeenCalledOnce();
    expect(video.currentTime).toBe(12);
  });

  it("should keep playing when its link expires", () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    const video = renderPlayer();
    vi.spyOn(video, "readyState", "get").mockReturnValue(HTMLMediaElement.HAVE_METADATA);

    fireEvent.play(video);
    fireEvent.error(video);
    fireEvent.loadedMetadata(video);

    expect(play).toHaveBeenCalledOnce();
  });

  it("should say the video failed when loading it again fails too", () => {
    const video = renderPlayer();
    vi.spyOn(video, "readyState", "get").mockReturnValue(HTMLMediaElement.HAVE_METADATA);

    fireEvent.error(video);
    fireEvent.error(video);

    expect(screen.getByText("failed to load video")).toBeVisible();
  });
});
