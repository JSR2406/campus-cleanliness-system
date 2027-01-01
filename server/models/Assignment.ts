import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class Assignment extends Model {
  declare id: number;
  declare complaint_id: number;
  declare staff_id: number;
  declare assigned_by: number | null;
  declare status: 'Assigned' | 'In Progress' | 'Completed';
  declare assigned_at: Date;
  declare started_at: Date | null;
  declare completed_at: Date | null;
}

Assignment.init({
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  complaint_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
  },
  staff_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  assigned_by: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('Assigned', 'In Progress', 'Completed'),
    allowNull: false,
    defaultValue: 'Assigned',
  },
  started_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  completed_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  sequelize,
  modelName: 'Assignment',
  createdAt: 'assigned_at',
  updatedAt: false,
});
