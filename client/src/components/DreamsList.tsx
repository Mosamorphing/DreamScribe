import DreamCard from "./DreamCard";
import { Dream } from "../lib/data";

type DreamsListProps = {
  dreams: Dream[];
  isLoading?: boolean;
  error?: string | null;
  onDreamClick: (dream: Dream) => void;
};

const DreamsList = ({
  dreams,
  isLoading = false,
  error = null,
  onDreamClick,
}: DreamsListProps) => {
  return (
    <section className="pb-12 pt-4 px-6 sm:px-10">
      <div className="max-w-3xl mx-auto">
        <h3 className="text-xl font-semibold text-primary mb-6 font-dynapuff">Featured Dreams</h3>

        {isLoading ? (
          <p className="text-sm sm:text-base text-gray-600">Loading dreams...</p>
        ) : error ? (
          <p className="text-sm sm:text-base text-red-600">{error}</p>
        ) : dreams.length === 0 ? (
          <p className="text-sm sm:text-base text-gray-600">
            No dreams have been shared yet.
          </p>
        ) : (
          <div className="space-y-4">
            {dreams.map((dream) => (
              <DreamCard
                key={dream.id}
                dream={dream}
                onClick={() => onDreamClick(dream)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default DreamsList;
