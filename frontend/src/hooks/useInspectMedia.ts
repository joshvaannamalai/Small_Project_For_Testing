import { useMutation } from '@tanstack/react-query';
import { inspectMedia, type InspectResponse } from '../api/mediaApi';

export function useInspectMedia() {
  return useMutation<InspectResponse, Error, string>({
    mutationFn: (url: string) => inspectMedia({ url }),
  });
}
