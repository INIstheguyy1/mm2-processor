
/**
 * Processes a bulk input of policy numbers and returns an array of individual policy numbers
 * @param input - The bulk input string containing multiple policy numbers
 * @returns Array of cleaned individual policy numbers
 */
export const processBulkPolicyNumbers = (input: string): string[] => {
  if (!input.trim()) return [];

  // Split by common separators (newlines, commas, semicolons, spaces)
  const rawPolicies = input.split(/[\n,;\s]+/);

  // Filter out empty strings and clean each policy number
  return rawPolicies
    .map((policy) => policy.trim().toUpperCase())
    .filter((policy) => policy && isValidPolicyNumber(policy));
};

/**
 * Basic validation for policy numbers
 * @param policy - The policy number to validate
 * @returns Boolean indicating if the policy number format is valid
 */
export const isValidPolicyNumber = (policy: string): boolean => {
  // Common policy number format:
  // - IEI/TP/0424/17333411/PMO

  // This is a simplified validation - can be expanded for more precise validation
  const policyPattern = /^[A-Z]{3}\/[A-Z]{2}\/\d{4}\/\d{8}\/[A-Z]{3}$/;
  return policyPattern.test(policy);
};

/**
 * Format a policy number for display
 * @param policy - Raw policy number
 * @returns Formatted policy number
 */
export const formatPolicyNumber = (policy: string): string => {
  const cleanPolicy = policy.replace(/[-\s]/g, "").toUpperCase();

  // Try to apply standard formatting based on length and content
  if (cleanPolicy.length >= 20) {
    // Identify if it's a valid policy number format
    const policyMatch = cleanPolicy.match(
      /^([A-Z]{3})(\/[A-Z]{2})(\/\d{4})(\/\d{8})(\/[A-Z]{3})$/
    );

    if (policyMatch) {
      // Format as IEI/TP/0424/17333411/PMO
      return `${policyMatch[1]}${policyMatch[2]}${policyMatch[3]}${policyMatch[4]}${policyMatch[5]}`;
    }

    // Invalid format - just return cleaned version
    return cleanPolicy;
  }

  return cleanPolicy;
};

/**
 * Creates a delay with a Promise
 * @param ms - Milliseconds to delay
 */
export const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Hashes a phone number to show only the last 4 digits
 * @param phoneNumber - The phone number to hash
 * @returns Hashed phone number
 */
export const hashPhoneNumber = (phoneNumber: string): string => {
  if (!phoneNumber) return "";
  
  const digits = phoneNumber.replace(/\D/g, "");
  if (digits.length <= 4) return digits;
  
  const lastFour = digits.slice(-4);
  const maskedPart = digits.slice(0, -4).replace(/\d/g, "*");
  
  return `${maskedPart}${lastFour}`;
};

/**
 * Copies text to clipboard
 * @param text - Text to copy
 * @returns Promise that resolves when the text is copied
 */
export const copyToClipboard = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    console.error("Failed to copy to clipboard:", error);
    return false;
  }
};

/**
 * Local storage helpers for phone numbers and names
 */
export const savePhoneNumbersToLocalStorage = (
  numbers: { id: string; phoneNumber: string }[]
): void => {
  localStorage.setItem("mm2_phone_numbers", JSON.stringify(numbers));
};

export const getPhoneNumbersFromLocalStorage = (): { id: string; phoneNumber: string }[] => {
  const stored = localStorage.getItem("mm2_phone_numbers");
  return stored ? JSON.parse(stored) : [];
};

export const savePhoneNameMapping = (id: string, name: string): void => {
  const mappings = getPhoneNameMappings();
  mappings[id] = name;
  localStorage.setItem("mm2_name_mappings", JSON.stringify(mappings));
};

export const getPhoneNameMappings = (): Record<string, string> => {
  const stored = localStorage.getItem("mm2_name_mappings");
  return stored ? JSON.parse(stored) : {};
};

export const clearLocalStorageData = (): void => {
  localStorage.removeItem("mm2_phone_numbers");
  localStorage.removeItem("mm2_name_mappings");
};
