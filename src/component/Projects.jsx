import { PROJECTS } from "../content.js";
import BabyApp from "./BabyApp.jsx";
import NewTabLink from "./NewTabLink.jsx";

function Projects() {
  return (
    <>
      <h1>Projects</h1>
      <BabyApp source />
      <ul className="project-list">
        {PROJECTS.map((project) => (
          <li key={project.title}>
            <div>
              <h2>{project.title}</h2>
              <p>{project.description}</p>
            </div>
            <p className="project-tech">{project.tech}</p>
            <div className="actions">
              <NewTabLink href={project.href}>
                Open<span className="visually-hidden"> {project.title}</span>
              </NewTabLink>
              <NewTabLink href={project.source}>
                Source
                <span className="visually-hidden"> of {project.title}</span>
              </NewTabLink>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export default Projects;
