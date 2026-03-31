import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Link } from "wouter";
import SubmitDreamModal from "./SubmitDreamModal";

const Header = () => {
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);

  return (
    <>
      <header className="border-b border-gray-100 py-3 px-4 sm:py-4 sm:px-10">
        <div className="max-w-6xl mx-auto flex justify-between items-center gap-3">
          <Link href="/" className="text-primary text-base sm:text-xl font-bold font-dynapuff">
            Dreamville
          </Link>
          <Button
            className="rounded-full text-xs px-3 py-1 sm:text-sm sm:px-4 sm:py-2 font-medium font-dynapuff"
            variant="default"
            onClick={() => setIsSubmitModalOpen(true)}
          >
            Share your dreams
          </Button>
        </div>
      </header>

      {isSubmitModalOpen ? (
        <SubmitDreamModal
          onClose={() => setIsSubmitModalOpen(false)}
        />
      ) : null}
    </>
  );
};

export default Header;
