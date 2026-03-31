import { Button } from "@/components/ui/button";
import { useState } from "react";
import SubmitFeedbackModal from "./SubmitFeedbackModal";

const Footer = () => {
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);

  return (
    <>
      <footer className="py-6 px-6 text-center text-sm text-gray-600 sm:px-10">
        <p className="font-dynapuff">
          Brought to you by{" "}
          <a
            href="https://mosadoluwafasasi.com"
            target="_blank"
            rel="noopener noreferrer"
            className="cursor-pointer text-primary hover:underline"
          >
            mofasasi
          </a>
        </p>
        <Button
          className="mt-2 rounded-full font-dynapuff"
          onClick={() => setIsFeedbackModalOpen(true)}
        >
          Submit feedback
        </Button>
      </footer>

      {isFeedbackModalOpen ? (
        <SubmitFeedbackModal onClose={() => setIsFeedbackModalOpen(false)} />
      ) : null}
    </>
  );
};

export default Footer;
