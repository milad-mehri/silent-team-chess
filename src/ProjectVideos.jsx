import React from "react";

const videos = [
  {
    title: "Silent Team Chess | One Piece. One Player. One Team.",
    description: "See how one player controls one piece and how teammates share a clock.",
    id: "0NORjcfAy0o",
  },
  {
    title: "Silent Team Chess | Inside an Annotated Team Match",
    description: "Follow a full match with move ratings, replay pauses, and explanations of team decisions.",
    id: "P3TaJAmeyRg",
  },
];

export default function ProjectVideos() {
  return (
    <div className="project-videos">
      <h2>Watch the videos</h2>
      {videos.map((video) => (
        <section key={video.title}>
          <h3>{video.title}</h3>
          <p>{video.description}</p>
          <iframe
            title={video.title}
            src={`https://www.youtube-nocookie.com/embed/${video.id}`}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
          <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer">Watch on YouTube</a>
        </section>
      ))}
    </div>
  );
}
