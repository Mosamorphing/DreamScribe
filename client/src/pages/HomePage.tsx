import { useEffect, useState } from "react";
import Header from "../components/Header";
import HeroSection from "../components/HeroSection";
import DreamsList from "../components/DreamsList";
import Footer from "../components/Footer";
import DreamModal from "../components/DreamModal";
import { Dream } from "../lib/data";

export default function HomePage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDream, setSelectedDream] = useState<Dream | null>(null);
  const [activeCategory, setActiveCategory] = useState("All dreams");
  const [dreams, setDreams] = useState<Dream[]>([]);
  const [isLoadingDreams, setIsLoadingDreams] = useState(true);
  const [dreamsError, setDreamsError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const loadDreams = async () => {
      try {
        setIsLoadingDreams(true);

        const response = await fetch("/api/dreams");

        if (!response.ok) {
          throw new Error("Could not load dreams from the API.");
        }

        const dreamData = (await response.json()) as Dream[];

        if (!isMounted) {
          return;
        }

        setDreams(dreamData);
        setDreamsError(null);
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setDreamsError(
          error instanceof Error
            ? error.message
            : "Something went wrong while loading dreams.",
        );
      } finally {
        if (isMounted) {
          setIsLoadingDreams(false);
        }
      }
    };

    void loadDreams();

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredDreams = activeCategory === "All dreams"
    ? dreams
    : dreams.filter((dream) => dream.category === activeCategory);

  const handleOpenDreamModal = (dream: Dream) => {
    setSelectedDream(dream);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow">
        <HeroSection
          activeCategory={activeCategory}
          setActiveCategory={setActiveCategory}
        />
        <DreamsList
          dreams={filteredDreams}
          isLoading={isLoadingDreams}
          error={dreamsError}
          onDreamClick={handleOpenDreamModal}
        />
        <Footer />
        {isModalOpen && selectedDream ? (
          <DreamModal dream={selectedDream} onClose={handleCloseModal} />
        ) : null}
      </main>
    </div>
  );
}
