import "server-only";
import {
  seedVastuProject,
  type VastuBuildingState,
  type VastuFloor,
  type VastuHome,
  type VastuProjectState,
} from "./vastuData";

// Nothing edits this project at runtime, so it is built from code rather than
// persisted: a stored copy would only hide later corrections to the data.
const project = seedVastuProject();

export function getVastuProject(): VastuProjectState {
  return project;
}

export function findVastuHome(
  state: VastuProjectState,
  homeId: string
): { building: VastuBuildingState; floor: VastuFloor; home: VastuHome } | null {
  for (const building of state.buildings) {
    for (const floor of building.floors) {
      const home = floor.homes.find((h) => h.id === homeId);
      if (home) return { building, floor, home };
    }
  }
  return null;
}
