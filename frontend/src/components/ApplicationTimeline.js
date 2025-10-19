import { Check, X } from "lucide-react";

const TIMELINE_STAGES = [
  { key: "applied", label: "Applied" },
  { key: "screening", label: "Screening" },
  { key: "interviewing", label: "Interviewing" },
  { key: "offered", label: "Offered" },
  { key: "accepted", label: "Hired" }
];

const TERMINAL_STATUSES = ["rejected", "withdrawn"];

export default function ApplicationTimeline({ status }) {
  const isTerminal = TERMINAL_STATUSES.includes(status);
  
  const getStageStatus = (stageKey, index) => {
    if (isTerminal) {
      const currentIndex = TIMELINE_STAGES.findIndex(s => s.key === status);
      if (currentIndex === -1 || index === 0) {
        return index === 0 ? "completed" : "inactive";
      }
      return index < currentIndex ? "completed" : "rejected";
    }
    
    const currentIndex = TIMELINE_STAGES.findIndex(s => s.key === status);
    if (currentIndex === -1) return "inactive";
    
    if (index < currentIndex) return "completed";
    if (index === currentIndex) return "current";
    return "upcoming";
  };

  return (
    <div className="application-timeline">
      {isTerminal && (
        <div className={`timeline-terminal timeline-${status}`}>
          <X className="h-4 w-4" />
          <span className="capitalize">{status}</span>
        </div>
      )}
      
      <div className="timeline-track">
        {TIMELINE_STAGES.map((stage, index) => {
          const stageStatus = getStageStatus(stage.key, index);
          
          return (
            <div key={stage.key} className="timeline-stage">
              <div className={`timeline-connector ${stageStatus}`}>
                {index < TIMELINE_STAGES.length - 1 && (
                  <div className="timeline-line"></div>
                )}
              </div>
              
              <div className={`timeline-node ${stageStatus}`} data-testid={`timeline-${stage.key}`}>
                {stageStatus === "completed" && <Check className="h-3 w-3" />}
                {stageStatus === "rejected" && <X className="h-3 w-3" />}
              </div>
              
              <div className={`timeline-label ${stageStatus}`}>
                {stage.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
