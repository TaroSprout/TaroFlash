import { FSRS, generatorParameters, type Steps } from 'ts-fsrs'
import { FSRS_MAX_INTERVAL } from './defaults'

const DESIRED_RETENTION = 0.9
const LEARNING_STEPS: Steps = ['1m', '10m']
const RELEARNING_STEPS: Steps = ['10m']

const SCHEDULER_PARAMETERS = generatorParameters({
  enable_fuzz: true,
  request_retention: DESIRED_RETENTION,
  learning_steps: LEARNING_STEPS,
  relearning_steps: RELEARNING_STEPS,
  maximum_interval: FSRS_MAX_INTERVAL
})

export const SCHEDULER = new FSRS(SCHEDULER_PARAMETERS)
