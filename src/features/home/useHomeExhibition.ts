import { useQuery } from '@tanstack/react-query';
import { getHomeExhibition, getHomeDiscovery } from '@/entities/home/home.api';
import { homeKeys } from '@/entities/home/home.keys';
import type { HomeExhibition } from '@/entities/home/home.types';

export function useHomeExhibition() {
  return useQuery<HomeExhibition, Error>({
    queryKey: homeKeys.exhibition(),
    queryFn: getHomeExhibition,
    staleTime: 5 * 60 * 1000,
  });
}

export function useHomeDiscovery() {
  return useQuery({queryKey:homeKeys.discovery(),queryFn:({signal})=>getHomeDiscovery(signal),staleTime:5*60*1000});
}
