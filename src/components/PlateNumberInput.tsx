import React, { useState, useEffect } from "react";
import {
  processBulkPolicyNumbers,
  formatPolicyNumber,
  delay,
} from "../utils/plateNumberUtils";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { saveResultsToAirtable } from "@/lib/airtable";
import ProcessingIndicator from "./ProcessingIndicator";

interface PlateNumberInputProps {
  apiEndpoint?: string;
  airtableConfig?: {
    apiKey: string;
    baseId: string;
    tableName: string;
  };
}

const PlateNumberInput: React.FC<PlateNumberInputProps> = () => {
  const { toast } = useToast();
  const [inputValue, setInputValue] = useState<string>("");
  const [processedPlates, setProcessedPlates] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [count, setCount] = useState(0);
  const [currentItem, setCurrentItem] = useState(1);
  const [totalProcessed, setTotalProcessed] = useState(0);
  const [batchesCompleted, setBatchesCompleted] = useState(0);
  const [processingStatus, setProcessingStatus] = useState<
    "processing" | "saving" | "completed" | "error" | "idle"
  >("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [continuousProcessing, setContinuousProcessing] = useState(false);
  // const [lastProcessedNumber, setLastProcessedNumber] = useState<number | null>(
  //   null
  // );

  let lastProcessedNumber;

  // Add a ref to track the stop request
  const stopRequestedRef = React.useRef(false);

  useEffect(() => {
    const plates = processBulkPolicyNumbers(inputValue);
    setProcessedPlates(plates);
  }, [inputValue]);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
  };

  const handleClearInput = () => {
    setInputValue("");
  };

  const getNextBatchStartNumber = () => {
    // If we've already processed a number, start from the next number
    if (lastProcessedNumber !== null) {
      console.log("okay -------------------------------");
      console.log(lastProcessedNumber + 1);
      // Start from the number after the last processed one
      return lastProcessedNumber + 1;
    }

    if (processedPlates[0]) {
      // Extract the 8-digit number portion from the policy number
      return parseInt(processedPlates[0].substring(12, 20), 10);
    }

    return 0;
  };

  const processPlates = async (): Promise<boolean> => {
    if (processedPlates.length === 0 && lastProcessedNumber === null) {
      toast({
        title: "No Policy Numbers",
        description: "Please enter at least one valid Nigerian policy number.",
        variant: "destructive",
      });
      return false;
    }

    setProcessingStatus("processing");
    setCurrentItem(1);

    // Check if stop was requested before starting
    if (stopRequestedRef.current) {
      console.log("Processing stopped due to stop request");
      setProcessingStatus("completed");
      setContinuousProcessing(false);
      stopRequestedRef.current = false;
      return false;
    }

    try {
      const results = [];
      const startNumber = getNextBatchStartNumber();
      console.log("Starting batch with number:", startNumber);

      let lastNumber = startNumber - 1; // Initialize to startNumber - 1

      for (let i = 0; i < count; i++) {
        if (stopRequestedRef.current) {
          console.log("Stopping batch early due to stop request");
          break;
        }

        setCurrentItem(i + 1);

        const incrementPart = startNumber + i;
        lastNumber = incrementPart;

        const plate = `${inputValue
          .substring(0, inputValue.indexOf("/") + 8)
          .toString()
          .padStart(8, "0")}/${incrementPart}/PMO`;

        console.log(`Processing plate: ${plate}`);

        const endpoint = `https://api.dev.myagentpro.ng/api/v1/app/fixedagent/customer/akorede`;
        let response;
        try {
          response = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization:
                "Bearer eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJodHRwczovL2FwaS5kZXYubXlhZ2VudHByby5uZy9hcGkvdjEvYXBwL2F1dGgvbG9naW4iLCJpYXQiOjE3MzgzNTAwNDEsImV4cCI6MTc2OTg4NjA0MSwibmJmIjoxNzM4MzUwMDQxLCJqdGkiOiJsZTBidVJCWmZtaHlybWZOIiwic3ViIjoiMzEiLCJwcnYiOiI4N2UwYWYxZWY5ZmQxNTgxMmZkZWM5NzE1M2ExNGUwYjA0NzU0NmFhIn0.Lx2iIaIduXAy9gQPH2jvJF4WLCoy8Yol_s60KObEDwQ",
            },
            body: JSON.stringify({ plate }),
          });
        } catch (error) {
          console.error(`Error fetching: ${error}`);
          // Continue with the process even if an error occurs
          continue;
        }

        if (!response.ok) {
          console.error(`API error: ${response.status}`);
          // Continue with the process even if an API error occurs
          continue;
        } else {
          const data = await response.json();

          results.push({
            policyNumber: plate,
            responseData: data.data,
          });
        }
      }

      // Only update lastProcessedNumber AFTER the loop completes
      setTimeout(() => {
        lastProcessedNumber = lastNumber;
        console.log("Last processed number set to:", lastNumber);
      }, 0);

      setProcessingStatus("saving");
      const savedToAirtable = await saveResultsToAirtable(results);

      if (!savedToAirtable) {
        throw new Error("Failed to save results to Airtable");
      }

      setTotalProcessed((prev) => prev + results.length);
      setBatchesCompleted((prev) => prev + 1);

      console.log(
        "Batch completed successfully, continuousProcessing:",
        continuousProcessing
      );

      return true;
    } catch (error) {
      console.error("Processing error:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "An error occurred during processing."
      );
      setProcessingStatus("error");
      setContinuousProcessing(false);
      stopRequestedRef.current = false;

      toast({
        title: "Processing Error",
        description:
          error instanceof Error
            ? error.message
            : "An error occurred during processing.",
        variant: "destructive",
      });

      return false;
    }
  };

  const handleProcess = async () => {
    if (isProcessing) return;

    setIsProcessing(true);
    setContinuousProcessing(true);
    setBatchesCompleted(0);
    setTotalProcessed(0);
    setErrorMessage("");
    // Reset lastProcessedNumber to null only when starting a fresh process
    // This will make it use the inputValue as the starting point
    lastProcessedNumber = null;
    stopRequestedRef.current = false;

    await processPlates();

    // This method will kick off the continuous processing
    continueBatchProcessing();
  };

  const continueBatchProcessing = async () => {
    // Exit if stop was requested or if continuous processing is disabled
    if (stopRequestedRef.current || !continuousProcessing) {
      console.log(
        "Not continuing batch processing. Stop requested:",
        stopRequestedRef.current,
        "Continuous processing:",
        continuousProcessing
      );
      setIsProcessing(false);
      setProcessingStatus("completed");
      stopRequestedRef.current = false;
      return;
    }

    try {
      console.log("Continuing to next batch...");
      await delay(2000);

      // Double check that we should continue
      if (stopRequestedRef.current || !continuousProcessing) {
        console.log("Stop requested during delay. Stopping now.");
        setIsProcessing(false);
        setProcessingStatus("completed");
        stopRequestedRef.current = false;
        return;
      }

      const success = await processPlates();

      if (success && continuousProcessing && !stopRequestedRef.current) {
        // Call this function again to process the next batch
        continueBatchProcessing();
      } else {
        setIsProcessing(false);
        if (success) {
          setProcessingStatus("completed");
        }
        stopRequestedRef.current = false;
      }
    } catch (error) {
      console.error("Batch processing error:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "An error occurred during batch processing."
      );
      setProcessingStatus("error");
      setContinuousProcessing(false);
      setIsProcessing(false);
      stopRequestedRef.current = false;
    }
  };

  const stopProcessing = () => {
    console.log("Stop processing requested");
    stopRequestedRef.current = true;
    setContinuousProcessing(false);
    toast({
      title: "Processing Stopped",
      description: "Processing will stop after the current batch completes.",
    });
  };

  return (
    <div className="glass-card rounded-xl p-6 mb-6">
      <h2 className="card-header">Plate Numbers</h2>
      <p className="card-subtitle">
        Add spaces between plate numbers so they can be separated
      </p>

      <div className="relative">
        <textarea
          className="input-field w-full h-32 resize-none"
          placeholder="Paste plate numbers here"
          value={inputValue}
          onChange={handleInputChange}
          disabled={isProcessing}
        />

        {inputValue && !isProcessing && (
          <button
            onClick={handleClearInput}
            className="absolute top-3 right-3 text-slate-400 hover:text-slate-600 transition-colors"
            title="Clear input"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        )}
      </div>

      <div className="mt-4">
        <label
          htmlFor="count"
          className="block text-sm font-medium text-slate-700"
        >
          Count (policies per batch)
        </label>
        <input
          type="number"
          name="count"
          id="count"
          className="mt-1 block w-full rounded-md border-slate-300 bg-white py-2 px-3 text-slate-900 shadow-sm focus:border-indigo-300 focus:outline-none focus:ring-indigo-500 focus:ring focus:ring-offset-0"
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          disabled={isProcessing}
        />
      </div>

      {processedPlates.length > 0 && !isProcessing && (
        <div className="mt-4 animate-slide-up">
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-sm font-medium text-slate-700">
              Detected Plate Numbers
            </h3>
            <span className="text-xs text-slate-500">
              {processedPlates.length} found
            </span>
          </div>

          <div className="bg-white/50 border border-slate-100 rounded-lg p-3 max-h-40 overflow-y-auto">
            <div className="flex flex-wrap gap-2">
              {processedPlates.map((plate, index) => (
                <div
                  key={index}
                  className="px-3 py-1 bg-mint-100 text-mint-700 rounded-lg text-sm font-medium"
                >
                  {formatPolicyNumber(plate)}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-center mt-6 gap-4">
        {!isProcessing ? (
          <Button
            onClick={handleProcess}
            disabled={processedPlates.length === 0}
            className="btn-primary"
          >
            {`Process ${processedPlates.length} Plate Number${
              processedPlates.length !== 1 ? "s" : ""
            }`}
          </Button>
        ) : (
          <Button onClick={stopProcessing} variant="destructive">
            Stop Processing
          </Button>
        )}
      </div>

      {(isProcessing || processingStatus !== "idle") && (
        <div className="mt-6">
          <ProcessingIndicator
            currentItem={currentItem}
            totalItems={count}
            status={processingStatus}
            errorMessage={errorMessage}
            batchesCompleted={batchesCompleted}
          />
          <p className="text-sm text-center mt-4 text-slate-600">
            Total processed: {totalProcessed} plates
          </p>
        </div>
      )}
    </div>
  );
};

export default PlateNumberInput;
