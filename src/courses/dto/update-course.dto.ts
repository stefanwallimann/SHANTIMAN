import { CreateCourseDto } from './create-course.dto.js';
// Full replacement of the six required fields; legacy courses are completed when edited.
export class UpdateCourseDto extends CreateCourseDto {}
