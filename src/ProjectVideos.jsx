import { track } from "./analytics";
import React, { useState } from "react";
import { ExternalLink } from "lucide-react";

const videos = [
  {
    title: "How to play",
    duration: "0:30",
    description:
      "You’re the knight. Mia plays a pawn. You both want to move, but only one of you gets the turn.",
    id: "0NORjcfAy0o",
  },
  {
    title: "Match review",
    duration: "4:01",
    description:
      "In this scripted match, Black’s queen takes six turns in a row. When should she have waited?",
    id: "P3TaJAmeyRg",
    chapters: [
      [0, "Opening"],
      [49, "Queen blunder"],
      [138, "Knight fork"],
      [223, "Mate in one"],
    ],
  },
];

export default function ProjectVideos() {
  const [video, select] = useState(videos[0]);
  React.useEffect(() => {
    track(video === videos[0] ? "intro_open" : "walkthrough_open");
  }, [video]);
  const [start, seek] = useState(0);
  return (
    <div className="project-videos">
      <h2>Watch a game</h2>
      <div className="video-picker" role="group" aria-label="Choose a video">
        {videos.map((item) => (
          <button
            key={item.id}
            aria-pressed={item === video}
            onClick={() => {
              if (video !== item) {
                select(item);
                seek(0);
              }
            }}
          >
            {item.title} <small>{item.duration}</small>
          </button>
        ))}
      </div>
      <p>{video.description}</p>
      <iframe
        key={video.id + start}
        title={video.title}
        src={`https://www.youtube-nocookie.com/embed/${video.id}?start=${start}&playsinline=1`}
        allow="autoplay; encrypted-media; picture-in-picture; web-share"
        allowFullScreen
      />
      {video.chapters && (
        <div
          className="video-chapters"
          role="group"
          aria-label="Start match at"
        >
          {video.chapters.map(([time, label]) => (
            <button
              key={time}
              aria-pressed={start === time}
              onClick={() => seek(time)}
            >
              <b>
                {Math.floor(time / 60)}:{String(time % 60).padStart(2, "0")}
              </b>{" "}
              {label}
            </button>
          ))}
        </div>
      )}
      <a
        href={`https://www.youtube.com/watch?v=${video.id}&t=${start}s`}
        target="_blank"
        rel="noreferrer"
      >
        Watch on YouTube <ExternalLink size={14} aria-hidden="true" />
      </a>
    </div>
  );
}
